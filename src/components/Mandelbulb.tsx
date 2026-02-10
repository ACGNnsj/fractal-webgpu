import React, { useRef, useEffect, useState } from 'react';

const Mandelbulb: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const statusElRef = useRef<HTMLSpanElement>(null);
    const [params, setParams] = useState({
        zoom: 1.0,
        scrollX: 0.0,
        rotationX: 0.0,
        rotationY: 0.0
    });
    const [power, setPower] = useState(12.0);
    const [mandelbulbIter, setMandelbulbIter] = useState(10);
    const [raymarchIter, setRaymarchIter] = useState(200);
    const [moveSpeed, setMoveSpeed] = useState(0.01);
    const [cameraZ, setCameraZ] = useState(3.0);
    const [maxDistance, setMaxDistance] = useState(200.0);

    type Vec3 = [number, number, number];

    const stateRef = useRef({
        rotationX: 0.0,
        rotationY: 0.0,
        zoom: 1.0,
        cameraPos: [68, 68, 68] as Vec3,
        isDragging: false,
        lastMouseX: 0,
        lastMouseY: 0,
        device: null as GPUDevice | null,
        pipeline: null as GPURenderPipeline | null,
        bindGroup: null as GPUBindGroup | null,
        uniformBuffer: null as GPUBuffer | null,
        context: null as GPUCanvasContext | null,
        animationId: 0,
        keys: {
            KeyW: false,
            KeyA: false,
            KeyS: false,
            KeyD: false,
            KeyQ: false,
            KeyE: false
        },
        scrollX: 0.0,
        power: 12.0,
        mandelbulbIter: 10,
        raymarchIter: 200,
        moveSpeed: 0.01,
        cameraZ: 3.0,
        maxDistance: 200.0,
        isDirty: false
    });

    const handlePowerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setPower(value);
        stateRef.current.power = value;
        stateRef.current.isDirty = true;
    };
    const handleMandelbulbIterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseInt(e.target.value);
        setMandelbulbIter(value);
        stateRef.current.mandelbulbIter = value;
        stateRef.current.isDirty = true;
    };
    const handleRaymarchIterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseInt(e.target.value);
        setRaymarchIter(value);
        stateRef.current.raymarchIter = value;
        stateRef.current.isDirty = true;
    };
    const handleMoveSpeedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setMoveSpeed(value);
        stateRef.current.moveSpeed = value;
        stateRef.current.isDirty = true;
    };
    const handleCameraZChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setCameraZ(value);
        stateRef.current.cameraZ = value;
        stateRef.current.isDirty = true;
    };
    const handleMaxDistanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setMaxDistance(value);
        stateRef.current.maxDistance = value;
        stateRef.current.isDirty = true;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code in stateRef.current.keys) {
            stateRef.current.keys[e.code as keyof typeof stateRef.current.keys] = true;
            stateRef.current.isDirty = true;
            e.preventDefault();
        }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code in stateRef.current.keys) {
            stateRef.current.keys[e.code as keyof typeof stateRef.current.keys] = false;
            stateRef.current.isDirty = true;
        }
    };

    const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!canvasRef.current) {
            return;
        }
        const rect = canvasRef.current.getBoundingClientRect();
        stateRef.current.lastMouseX = e.clientX - rect.left;
        stateRef.current.lastMouseY = e.clientY - rect.top;
        stateRef.current.isDragging = true;
        canvasRef.current.style.cursor = 'grabbing';
        e.preventDefault();
    };
    const handleWindowMouseUp = () => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }
        stateRef.current.isDragging = false;
        canvas.style.cursor = 'grab';
        stateRef.current.isDirty = true;
    };
    const handleWindowMouseMove = (e: MouseEvent) => {
        const { isDragging, lastMouseX, lastMouseY } = stateRef.current;
        if (!isDragging || !canvasRef.current) {
            return;
        }

        const rect = canvasRef.current.getBoundingClientRect();
        const dx = (e.clientX - rect.left) - lastMouseX;
        const dy = (e.clientY - rect.top) - lastMouseY;

        stateRef.current.lastMouseX = e.clientX - rect.left;
        stateRef.current.lastMouseY = e.clientY - rect.top;

        stateRef.current.rotationY += dx * 0.0015;
        stateRef.current.rotationX += dy * 0.0015;
        stateRef.current.rotationX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, stateRef.current.rotationX));

        setParams(prev => ({
            ...prev,
            rotationX: parseFloat(stateRef.current.rotationX.toFixed(3)),
            rotationY: parseFloat(stateRef.current.rotationY.toFixed(3))
        }));
        stateRef.current.isDirty = true;
    };

    const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        e.stopPropagation();

        if (e.deltaY !== 0) {
            const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
            stateRef.current.zoom *= zoomFactor;
            stateRef.current.zoom = Math.max(0.1, Math.min(10.0, stateRef.current.zoom));
        }

        if (e.deltaX !== 0) {
            stateRef.current.scrollX += e.deltaX * 0.001;
            stateRef.current.scrollX = Math.max(-Math.PI, Math.min(Math.PI, stateRef.current.scrollX));
        }

        setParams(prev => ({
            ...prev,
            zoom: parseFloat(stateRef.current.zoom.toFixed(2)),
            scrollX: parseFloat(stateRef.current.scrollX.toFixed(3))
        }));
        stateRef.current.isDirty = true;
    };

    const vec3Normalize = (v: Vec3): Vec3 => {
        const len = Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2);
        return len === 0 ? [0, 0, 0] : [v[0] / len, v[1] / len, v[2] / len];
    };
    const vec3Cross = (a: Vec3, b: Vec3): Vec3 => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];

    const initWebGPU = async () => {
        const canvas = canvasRef.current;
        const statusEl = statusElRef.current;
        if (!canvas || !statusEl) {
            return;
        }

        if (!('gpu' in navigator)) {
            statusEl.textContent = 'WebGPU not supported';
            return;
        }

        const adapter = await navigator.gpu.requestAdapter();
        const device = await adapter?.requestDevice();
        if (!device) {
            statusEl.textContent = 'Failed to get GPU adapter';
            return;
        }
        stateRef.current.device = device;

        const context = canvas.getContext('webgpu') as GPUCanvasContext;
        const format = navigator.gpu.getPreferredCanvasFormat();
        stateRef.current.context = context;

        const resizeCanvas = () => {
            if (!canvas || !context) {
                return;
            }
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.floor(window.innerWidth * dpr);
            canvas.height = Math.floor(window.innerHeight * dpr);
            context.configure({ device, format, alphaMode: 'opaque' });
            stateRef.current.isDirty = true;
        };
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        const uniformBufferSize = 64;
        const uniformBuffer = device.createBuffer({
            size: uniformBufferSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        stateRef.current.uniformBuffer = uniformBuffer;

        const shaderCode = /* wgsl */`
struct Uniforms {
    res: vec2f,
    rotation: vec2f,
    zoom: f32,
    cameraZ: f32,
    cameraPosX: f32,
    cameraPosY: f32,
    cameraPosZ: f32,
    scrollX: f32,
    power: f32,
    mandelbulbIter: f32,
    raymarchIter: f32,
    time: f32,
    maxDistance: f32,
    _pad1: f32,
};
@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct VSOut {
    @builtin(position) pos: vec4f,
    @location(0) uv: vec2f,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VSOut {
    let positions = array<vec2f, 3>(
        vec2f(-1.0, -1.0),
        vec2f(3.0, -1.0),
        vec2f(-1.0, 3.0)
    );
    var out: VSOut;
    let p = positions[vid];
    out.pos = vec4f(p, 0.0, 1.0);
    out.uv = 0.5 * (p + vec2f(1.0, 1.0));
    return out;
}

struct MandelbulbResult {
    distance: f32,
    iter: i32,
};

fn mandelbulb_distance(p: vec3f) -> MandelbulbResult {
    var result: MandelbulbResult;
    result.iter = 0;
    let spaceRepetition = vec3f(3.5);
    let MAX_ITER = i32(uniforms.mandelbulbIter);
    let pos = opRepeat(p, spaceRepetition);
    
    var z = pos;
    var dr = 1.0;
    var r = length(z);
    let pow_val = uniforms.power;
    let pow_minus_1 = pow_val - 1.0;

    for (var i = 0; i < MAX_ITER; i++) {
        result.iter = i;
        if (r > 4.0) {
            break;
        }
        
        var theta = acos(clamp(z.z / r, -1.0, 1.0));
        var phi = atan2(z.y, z.x);
        
        let r_pow = pow(r, pow_minus_1);
        dr = r_pow * pow_val * dr + 1.5;
        let zr = r_pow * r;
        
        theta = theta * pow_val;
        phi = phi * pow_val;
        
        z = zr * vec3f(sin(theta)*cos(phi), sin(phi)*sin(theta), cos(theta)) + pos;
        r = length(z);
    }
    
    result.distance = abs(0.5 * log(r) * r / dr);
    return result;
}

fn opRepeat(p: vec3f, distance: vec3f) -> vec3f {
    return (p + 0.5 * distance) % distance - 0.5 * distance;
}

struct RaymarchResult {
    distanceTraveled: f32,
    iter: i32,
    collision: vec3f,
    isHit: bool,
};

fn raymarch(ro: vec3f, rd: vec3f) -> RaymarchResult {
    var result: RaymarchResult;
    result.iter = 0;
    result.distanceTraveled = 0.0;
    result.collision = ro;
    result.isHit = false;
    
    var position = ro;
    var direction = rd;
    let scrollX = uniforms.scrollX;
    let scrollXRotate = mat3x3f(
        1.0,  sin(scrollX)*0.05, 0.0,
        -sin(scrollX)*0.05, 1.0, 0.0,
        0.0,             0.0,            1.0
    );
    
    let MAX_ITER = i32(uniforms.raymarchIter);
    let hitThreshold = 0.00015;
    let MAX_DISTANCE = uniforms.maxDistance;

    for (var i = 0; i < MAX_ITER; i++) {
        result.iter = i;
        if (result.distanceTraveled > MAX_DISTANCE) { // 保留完整大括号格式
            break;
        }
        
        let mResult = mandelbulb_distance(position);
        let d = mResult.distance;
        
        if (d < hitThreshold * result.distanceTraveled) {
            result.isHit = true;
            break;
        }
        
        position += d * direction;
        direction = scrollXRotate * direction;
        result.distanceTraveled += d;
    }
    
    result.collision = position;
    return result;
}

fn hsl2rgb(c: vec3f) -> vec3f {
    let rgb = clamp(
        abs(((c.x*6.0 + vec3f(0.0,4.0,2.0))%6.0)-vec3f(3.0))-vec3f(1.0),
        vec3f(0.0), vec3f(1.0)
    );
    return c.z + c.y*(rgb - vec3f(0.5))*(1.0 - abs(2.0*c.z - 1.0));
}

fn getColor(it: f32, d: f32) -> vec3f {
    return hsl2rgb(vec3f(d, 0.5, 1.0 - pow(it, 0.8)));
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4f {
    let screenSize = uniforms.res;
    let pixel = (in.uv * 2.0 - vec2f(1.0)) * vec2f(
        screenSize.x/screenSize.y, 1.0
    ) / uniforms.zoom;
    
    let rotX = uniforms.rotation.x;
    let rotY = uniforms.rotation.y;
    let sinP = sin(rotX);
    let cosP = cos(rotX);
    let sinY = sin(rotY);
    let cosY = cos(rotY);
    let cameraRot = mat4x4f(
        cosY, 0.0, -sinY, 0.0,
        0.0, 1.0, 0.0, 0.0,
        sinY, 0.0, cosY, 0.0,
        0.0, 0.0, 0.0, 1.0
    ) * mat4x4f(
        1.0, 0.0, 0.0, 0.0,
        0.0, cosP, sinP, 0.0,
        0.0, -sinP, cosP, 0.0,
        0.0, 0.0, 0.0, 1.0
    );
    
    let cameraPos = vec3f(uniforms.cameraPosX, uniforms.cameraPosY, uniforms.cameraPosZ);
    let rayDir = normalize((cameraRot * vec4f(pixel.x, pixel.y, uniforms.cameraZ, 0.0)).xyz);
    
    let marchResult = raymarch(cameraPos, rayDir);
    
    var color = vec3f(0.0);
    if (marchResult.isHit) {
        let it = f32(marchResult.iter)/f32(i32(uniforms.raymarchIter));
        let d = distance(marchResult.collision, vec3f(3.5)/2.0);
        color = getColor(it, d);
    }
    
    return vec4f(color, 1.0);
}
        `;

        const module = device.createShaderModule({ code: shaderCode });
        const pipeline = device.createRenderPipeline({
            layout: 'auto',
            vertex: { module, entryPoint: 'vs_main' },
            fragment: { module, entryPoint: 'fs_main', targets: [{ format }] },
            primitive: { topology: 'triangle-list' },
        });
        stateRef.current.pipeline = pipeline;

        const bindGroup = device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });
        stateRef.current.bindGroup = bindGroup;

        const frame = () => {
            const {
                device, pipeline, bindGroup, uniformBuffer, context,
                rotationX, rotationY, zoom, cameraPos, keys,
                scrollX, power, mandelbulbIter, raymarchIter, moveSpeed, cameraZ, maxDistance, isDirty
            } = stateRef.current;
            if (!device || !pipeline || !bindGroup || !uniformBuffer || !context || !canvas) {
                stateRef.current.animationId = requestAnimationFrame(frame);
                return;
            }

            const shouldRender = isDirty || Object.values(keys).some(v => v) || stateRef.current.isDragging;
            if (shouldRender) {
                const sinY = Math.sin(rotationY);
                const cosY = Math.cos(rotationY);
                const sinP = Math.sin(rotationX);
                const cosP = Math.cos(rotationX);
                const forward: Vec3 = vec3Normalize([sinY * cosP, -sinP, cosY * cosP]);
                const right: Vec3 = vec3Normalize([cosY, 0.0, -sinY]);
                const up: Vec3 = vec3Normalize(vec3Cross(forward, right));
                const moveSpeedVal = moveSpeed * zoom;
                let newCameraPos = [...cameraPos] as Vec3;

                if (keys.KeyW) {
                    newCameraPos[0] += forward[0] * moveSpeedVal;
                    newCameraPos[1] += forward[1] * moveSpeedVal;
                    newCameraPos[2] += forward[2] * moveSpeedVal;
                }
                if (keys.KeyS) {
                    newCameraPos[0] -= forward[0] * moveSpeedVal;
                    newCameraPos[1] -= forward[1] * moveSpeedVal;
                    newCameraPos[2] -= forward[2] * moveSpeedVal;
                }
                if (keys.KeyA) {
                    newCameraPos[0] -= right[0] * moveSpeedVal;
                    newCameraPos[2] -= right[2] * moveSpeedVal;
                }
                if (keys.KeyD) {
                    newCameraPos[0] += right[0] * moveSpeedVal;
                    newCameraPos[2] += right[2] * moveSpeedVal;
                }
                if (keys.KeyQ) {
                    newCameraPos[1] += up[1] * moveSpeedVal;
                }
                if (keys.KeyE) {
                    newCameraPos[1] -= up[1] * moveSpeedVal;
                }

                stateRef.current.cameraPos = newCameraPos;

                const data = new Float32Array([
                    canvas.width, canvas.height,
                    rotationX, rotationY,
                    zoom,
                    cameraZ,
                    newCameraPos[0],
                    newCameraPos[1],
                    newCameraPos[2],
                    scrollX,
                    power,
                    mandelbulbIter,
                    raymarchIter,
                    performance.now() / 1000,
                    maxDistance,
                    0.0,
                ]);
                device.queue.writeBuffer(uniformBuffer, 0, data);

                const encoder = device.createCommandEncoder();
                const textureView = context.getCurrentTexture().createView();
                const pass = encoder.beginRenderPass({
                    colorAttachments: [{
                        view: textureView,
                        clearValue: { r: 0, g: 0, b: 0, a: 1 },
                        loadOp: 'clear',
                        storeOp: 'store',
                    }],
                });
                pass.setPipeline(pipeline);
                pass.setBindGroup(0, bindGroup);
                pass.draw(3);
                pass.end();
                device.queue.submit([encoder.finish()]);

                if (!Object.values(keys).some(v => v) && !stateRef.current.isDragging) {
                    stateRef.current.isDirty = false;
                }
            }

            stateRef.current.animationId = requestAnimationFrame(frame);
        };

        stateRef.current.isDirty = true;
        statusEl.textContent = '纵向滚轮缩放 | 横向滚轮扭曲光路 | WASDQE移动 | 鼠标拖拽旋转镜头 | Z值控制视锥宽窄 | 最大距离控制渲染范围';
        requestAnimationFrame(frame);
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            canvas.style.cursor = 'grab';
        }

        window.addEventListener('keydown', handleKeyDown, { passive: false });
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('mouseup', handleWindowMouseUp);
        window.addEventListener('mousemove', handleWindowMouseMove);

        initWebGPU();

        return () => {
            cancelAnimationFrame(stateRef.current.animationId);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('mouseup', handleWindowMouseUp);
            window.removeEventListener('mousemove', handleWindowMouseMove);
            if (stateRef.current.device) {
                stateRef.current.device.destroy();
            }
        };
    }, []);

    return (
        <div style={{
            margin: 0, padding: 0, height: '100vh',
            background: '#000', color: '#ddd', fontFamily: 'system-ui',
            display: 'flex', flexDirection: 'column', overflow: 'hidden'
        }}>
            <div style={{
                padding: '8px 12px', background: '#111', borderBottom: '1px solid #222',
                display: 'flex', alignItems: 'center', gap: 16
            }}>
                <div>
                    <span style={{ fontWeight: 600 }}>Mandelbulb</span>
                    <span ref={statusElRef} style={{ marginLeft: 12, fontSize: 12, opacity: 0.8 }}>初始化中...</span>
                </div>
                <div style={{ fontSize: 12, display: 'grid', gridTemplateColumns: 'repeat(4, auto)', gap: 10 }}>
                    <span>缩放: {params.zoom}</span>
                    <span>旋转X: {params.rotationX}</span>
                    <span>旋转Y: {params.rotationY}</span>
                    <span>扭曲值: {params.scrollX.toFixed(3)}</span>
                </div>
                <div style={{ display: 'flex', gap: 12, flex: 1, flexWrap: 'nowrap' }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>镜头移速: {moveSpeed.toFixed(4)}</label>
                        <input
                            type="range" min="0.001" max="0.1" step="0.001" value={moveSpeed}
                            onChange={handleMoveSpeedChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>曼德尔球幂次: {power.toFixed(1)}</label>
                        <input
                            type="range" min="2" max="22" step="0.1" value={power}
                            onChange={handlePowerChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>曼德尔球迭代上限: {mandelbulbIter}</label>
                        <input
                            type="range" min="2" max="100" value={mandelbulbIter}
                            onChange={handleMandelbulbIterChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>光线步进迭代上限: {raymarchIter}</label>
                        <input
                            type="range" min="20" max="500" value={raymarchIter}
                            onChange={handleRaymarchIterChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>射线Z值: {cameraZ.toFixed(2)}</label>
                        <input
                            type="range" min="0.1" max="5.0" step="0.01" value={cameraZ}
                            onChange={handleCameraZChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                        <label style={{ fontSize: 12, marginRight: 8 }}>最大渲染距离: {maxDistance.toFixed(0)}</label>
                        <input
                            type="range" min="10" max="500" step="1" value={maxDistance}
                            onChange={handleMaxDistanceChange}
                            style={{ width: '100%', verticalAlign: 'middle' }}
                        />
                    </div>
                </div>
            </div>
            <div style={{ flex: 1, background: '#000' }}>
                <canvas
                    ref={canvasRef}
                    onMouseDown={handleCanvasMouseDown}
                    onWheel={handleCanvasWheel}
                    style={{
                        width: '100%', height: '100%', display: 'block', border: '1px solid #222',
                        touchAction: 'none'
                    }}
                />
            </div>
        </div>
    );
};

export default Mandelbulb;