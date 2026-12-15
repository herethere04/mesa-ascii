use wasm_bindgen::prelude::*;
use wgpu::{util::DeviceExt, *};

#[wasm_bindgen]
pub struct Stage {
    surface: Surface<'static>,
    device: Device,
    queue: Queue,
    pipeline: RenderPipeline,
    vertices: Buffer,
    count: u32,
    parameters: Buffer,
    group: BindGroup,
    depth: TextureView,
    color: TextureView,
}

fn error(e: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&e.to_string())
}

#[wasm_bindgen]
pub async fn setup(canvas: web_sys::HtmlCanvasElement, model: Vec<f32>) -> Result<Stage, JsValue> {
    if model.len() % 27 != 0 || model.is_empty() {
        return Err(error("Geometria inválida"));
    }
    let (width, height) = (canvas.width(), canvas.height());
    let instance = Instance::new(&InstanceDescriptor {
        backends: Backends::BROWSER_WEBGPU,
        ..Default::default()
    });
    let surface = instance
        .create_surface(SurfaceTarget::Canvas(canvas))
        .map_err(error)?;
    let adapter = instance
        .request_adapter(&RequestAdapterOptions {
            compatible_surface: Some(&surface),
            ..Default::default()
        })
        .await
        .map_err(error)?;
    let (device, queue) = adapter
        .request_device(&DeviceDescriptor::default())
        .await
        .map_err(error)?;
    let config = surface
        .get_default_config(&adapter, width, height)
        .ok_or_else(|| error("Formato de superfície indisponível"))?;
    surface.configure(&device, &config);
    let target = |format| {
        device
            .create_texture(&TextureDescriptor {
                label: None,
                size: Extent3d {
                    width,
                    height,
                    depth_or_array_layers: 1,
                },
                mip_level_count: 1,
                sample_count: 4,
                dimension: TextureDimension::D2,
                format,
                usage: TextureUsages::RENDER_ATTACHMENT,
                view_formats: &[],
            })
            .create_view(&Default::default())
    };
    let depth = target(TextureFormat::Depth24Plus);
    let color = target(config.format);
    let validation = device.push_error_scope(ErrorFilter::Validation);
    let shader = device.create_shader_module(include_wgsl!("scene.wgsl"));
    let info = shader.get_compilation_info().await;
    if let Some(issue) = info
        .messages
        .iter()
        .find(|m| m.message_type == CompilationMessageType::Error)
    {
        return Err(error(&issue.message));
    }
    let pipeline = device.create_render_pipeline(&RenderPipelineDescriptor {
        label: Some("Clareira"),
        layout: None,
        vertex: VertexState {
            module: &shader,
            entry_point: Some("vs"),
            compilation_options: Default::default(),
            buffers: &[VertexBufferLayout {
                array_stride: 36,
                step_mode: VertexStepMode::Vertex,
                attributes: &vertex_attr_array![0=>Float32x3,1=>Float32x3,2=>Float32x3],
            }],
        },
        primitive: PrimitiveState::default(),
        depth_stencil: Some(DepthStencilState {
            format: TextureFormat::Depth24Plus,
            depth_write_enabled: true,
            depth_compare: CompareFunction::Less,
            stencil: Default::default(),
            bias: Default::default(),
        }),
        multisample: MultisampleState {
            count: 4,
            ..Default::default()
        },
        fragment: Some(FragmentState {
            module: &shader,
            entry_point: Some("fs"),
            compilation_options: Default::default(),
            targets: &[Some(ColorTargetState {
                format: config.format,
                blend: None,
                write_mask: ColorWrites::ALL,
            })],
        }),
        multiview_mask: None,
        cache: None,
    });
    if let Some(issue) = validation.pop().await {
        return Err(error(issue));
    }
    let mut data = Vec::with_capacity(model.len() + 54);
    for [x, z] in [
        [-12., -12.],
        [12., -12.],
        [12., 12.],
        [-12., -12.],
        [12., 12.],
        [-12., 12.],
    ] {
        data.extend_from_slice(&[x, 0., z, 0., 1., 0., 0.12, 0.16, 0.13]);
    }
    data.extend_from_slice(&model);
    let count = (data.len() / 9) as u32;
    let vertices = device.create_buffer_init(&util::BufferInitDescriptor {
        label: None,
        contents: bytemuck::cast_slice(&data),
        usage: BufferUsages::VERTEX,
    });
    let parameters = device.create_buffer(&BufferDescriptor {
        label: None,
        size: 16,
        usage: BufferUsages::UNIFORM | BufferUsages::COPY_DST,
        mapped_at_creation: false,
    });
    let group = device.create_bind_group(&BindGroupDescriptor {
        label: None,
        layout: &pipeline.get_bind_group_layout(0),
        entries: &[BindGroupEntry {
            binding: 0,
            resource: parameters.as_entire_binding(),
        }],
    });
    Ok(Stage {
        surface,
        device,
        queue,
        pipeline,
        vertices,
        count,
        parameters,
        group,
        depth,
        color,
    })
}

#[wasm_bindgen]
impl Stage {
    pub fn draw(&self, az: f32, fire: bool, time: f32) -> Result<(), JsValue> {
        let flicker = if fire {
            1. + 0.06 * (time * 6.7).sin() + 0.04 * (time * 13.).sin()
        } else {
            0.
        };
        self.queue.write_buffer(
            &self.parameters,
            0,
            bytemuck::cast_slice(&[az.sin(), az.cos(), flicker, time]),
        );
        let image = self.surface.get_current_texture().map_err(error)?;
        let target = image.texture.create_view(&Default::default());
        let mut encoder = self.device.create_command_encoder(&Default::default());
        {
            let mut pass = encoder.begin_render_pass(&RenderPassDescriptor {
                label: None,
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &self.color,
                    depth_slice: None,
                    resolve_target: Some(&target),
                    ops: Operations {
                        load: LoadOp::Clear(Color::BLACK),
                        store: StoreOp::Discard,
                    },
                })],
                depth_stencil_attachment: Some(RenderPassDepthStencilAttachment {
                    view: &self.depth,
                    depth_ops: Some(Operations {
                        load: LoadOp::Clear(1.),
                        store: StoreOp::Discard,
                    }),
                    stencil_ops: None,
                }),
                timestamp_writes: None,
                occlusion_query_set: None,
                multiview_mask: None,
            });
            pass.set_pipeline(&self.pipeline);
            pass.set_bind_group(0, &self.group, &[]);
            pass.set_vertex_buffer(0, self.vertices.slice(..));
            pass.draw(0..6, 0..1);
            pass.draw(6..self.count, 1..3);
            pass.draw(0..6, 3..4);
        }
        self.queue.submit([encoder.finish()]);
        image.present();
        Ok(())
    }
}
