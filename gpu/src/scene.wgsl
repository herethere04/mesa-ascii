@group(0) @binding(0) var<uniform> params: vec4f;
struct Output {
    @builtin(position) position:vec4f,
    @location(0) world:vec3f,
    @location(1) norm:vec3f,
    @location(2) tint:vec3f,
    @location(3) @interpolate(flat) pass_id:u32,
}
@vertex fn vs(@location(0) xyz:vec3f,@location(1) normal:vec3f,@location(2) color:vec3f,
              @builtin(instance_index) pass_id:u32)->Output {
    var p=xyz;
    if pass_id==1u {
        p=vec3f(p.x-0.55*p.y,0.003,p.z+0.38*p.y);
    }
    let right=vec3f(params.y,0.,-params.x);
    let forward=vec3f(params.x,0.,params.y);
    if pass_id==3u {
        // Plano voltado para a câmera, com a base na brasa do braseiro.
        p=vec3f(1.5,0.80,1.5)+right*xyz.x*0.037+vec3f(0.,(xyz.z+12.)*0.038,0.);
    }
    let horizontal=dot(p,right);
    let d=dot(p,forward);
    let vertical=0.78*(p.y-0.55)-0.62578*d;
    let depth=0.5-(0.62578*p.y+0.78*d)/40.;
    return Output(vec4f(horizontal*0.225,vertical*0.4,depth,1.),p,normal,color,pass_id);
}
fn noise(p:vec2f)->f32 {
    let f=fract(p*vec2f(0.103,0.167));
    return fract(23.7*dot(f,f.yx+vec2f(0.33)));
}
@fragment fn fs(v:Output)->@location(0) vec4f {
    let p=v.world;
    let n=select(normalize(v.norm),vec3f(0.,1.,0.),v.pass_id==1u);
    let key=normalize(vec3f(0.55,1.,-0.38));
    let eye=normalize(vec3f(params.x,0.84,params.y));
    let lamp=vec3f(1.5,1.15,1.5)-p;
    let warm=vec3f(1.,0.41,0.12)*params.z;
    var albedo=v.tint;
    let gradient=max(fwidth(p.xz),vec2f(0.001));
    var grid=0.;
    if v.pass_id!=2u {
        let xy=p.xz;
        let grain=noise(floor(xy*5.))*0.17+noise(floor(xy*42.))*0.36;
        albedo=mix(vec3f(0.05,0.085,0.076),vec3f(0.24,0.20,0.14),
            1.-smoothstep(0.45,1.25,abs(xy.y-0.5+0.35*sin(xy.x))))*(0.67+grain);
        let line=abs(fract(xy-0.5)-0.5)/gradient;
        grid=1.-smoothstep(0.25,1.1,min(line.x,line.y));
    }
    if v.pass_id==3u {
        let height=(p.y-0.80)/0.91;
        let h=height/max(0.1,params.z);
        let time=params.w;
        let shift=dot(p.xz-vec2f(1.5),vec2f(params.y,-params.x));
        let curl=sin(12.*h-time*5.)*0.03*sin(h*3.)+sin(8.*h-time*3.1)*0.065*h;
        let d=abs(shift+curl);
        let width=0.16*(1.-h)*smoothstep(-0.12,0.16,h)*(1.+0.18*sin(16.*h-time*7.));
        let side=abs(abs(shift-curl)-0.119)+0.20*h;
        if params.z==0. || (d>width && side>0.104+0.013*sin(9.*time)) {discard;}
        let core=clamp(1.-h*1.25-d*3.,0.,1.);
        return vec4f(1.,0.28+0.7*core,0.042+0.55*core*core,1.);
    }
    let in_shadow=select(1.,0.18,v.pass_id==1u);
    let moon=vec3f(0.43,0.65,1.)*(0.22+max(dot(n,key),0.)*0.94*in_shadow);
    let rim=pow(1.-max(0.,dot(n,eye)),3.)*max(dot(n,key),0.)*0.12;
    let fire=warm*(4.5*max(dot(n,normalize(lamp)),0.)/(0.45+dot(lamp,lamp)));
    var light=albedo*(moon+fire*sqrt(in_shadow))+vec3f(0.51,0.78,1.)*rim+grid*vec3f(0.052,0.05,0.041);
    let offset=p-vec3f(1.5,1.14,1.5);
    let screen=offset-eye*dot(offset,eye);
    let halo=exp(-5.7*dot(screen,screen))*0.61 + exp(-1.05*dot(screen,screen))*0.11;
    light+=warm*halo*(1.-smoothstep(0.3,0.9,dot(offset,eye)));
    let haze=smoothstep(2.,6.,length(p.xz));
    light=mix(light,vec3f(0.015,0.027,0.045),haze*0.8);
    let edge=length(v.position.xy/vec2f(960.,540.)-vec2f(0.5));
    light*=1.1-smoothstep(0.22,0.78,edge)*0.70;
    return vec4f(pow(light/(1.+light),vec3f(0.4545)),1.);
}
