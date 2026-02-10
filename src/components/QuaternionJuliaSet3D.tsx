import React, { useRef, useEffect, useState } from 'react';

const QuaternionJuliaSet3D: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const statusElRef = useRef<HTMLSpanElement>(null);
    const [params, setParams] = useState({
        zoom: 1.0,
        scrollX: 0.0,
        rotationX: 0.0,
        rotationY: -3.1
    });
    const [cameraPos, setCameraPos] = useState({
        x: 0,
        y: 0,
        z: 3 // 相机默认在原点外3单位，分形固定在原点
    });
    const [fractalScale, setFractalScale] = useState(1);
    const [juliaCX, setJuliaCX] = useState(0.0);
    const [juliaCY, setJuliaCY] = useState(0.0);
    const [raymarchIter, setRaymarchIter] = useState(200);
    const [juliaIter, setJuliaIter] = useState(16);
    const [moveSpeed, setMoveSpeed] = useState(0.01);
    const [cameraZ, setCameraZ] = useState(3.0);
    // const [maxDistance, setMaxDistance] = useState(200.0);

    type Vec3 = [number, number, number];

    const stateRef = useRef({
        rotationX: 0.0,
        rotationY: -3.1,
        zoom: 1.0,
        cameraPos: [0.2, -0.2, 4] as Vec3, // 相机位置（分形在原点）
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
        fractalScale: 1,
        juliaCX: 0.0,
        juliaCY: 0.0,
        raymarchIter: 200,
        juliaIter: 16,
        moveSpeed: 0.01,
        cameraZ: 3.0,
        maxDistance: 200.0,
        isDirty: false
    });

    // 随机生成Cx/Cy
    const handleRandomCC = () => {
        const minVal = -0.8;
        const maxVal = 0.8;
        const randomCX = parseFloat((Math.random() * (maxVal - minVal) + minVal).toFixed(2));
        const randomCY = parseFloat((Math.random() * (maxVal - minVal) + minVal).toFixed(2));
        setJuliaCX(randomCX);
        setJuliaCY(randomCY);
        stateRef.current.juliaCX = randomCX;
        stateRef.current.juliaCY = randomCY;
        stateRef.current.isDirty = true;
    };

    // 参数变更处理
    const handleFractalScaleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setFractalScale(value);
        stateRef.current.fractalScale = value;
        stateRef.current.isDirty = true;
    };
    const handleJuliaCXChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setJuliaCX(value);
        stateRef.current.juliaCX = value;
        stateRef.current.isDirty = true;
    };
    const handleJuliaCYChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        setJuliaCY(value);
        stateRef.current.juliaCY = value;
        stateRef.current.isDirty = true;
    };
    const handleRaymarchIterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseInt(e.target.value);
        setRaymarchIter(value);
        stateRef.current.raymarchIter = value;
        stateRef.current.isDirty = true;
    };
    const handleJuliaIterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseInt(e.target.value);
        setJuliaIter(value);
        stateRef.current.juliaIter = value;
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
    // const handleMaxDistanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    //     const value = parseFloat(e.target.value);
    //     setMaxDistance(value);
    //     stateRef.current.maxDistance = value;
    //     stateRef.current.isDirty = true;
    // };

    // 键盘事件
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

    // 鼠标拖拽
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

    // 滚轮事件（分离缩放/扭曲）
    const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        e.stopPropagation();

        if (e.deltaY !== 0) {
            const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
            stateRef.current.zoom *= zoomFactor;
            stateRef.current.zoom = Math.max(0.1, Math.min(10.0, stateRef.current.zoom));
            setParams(prev => ({
                ...prev,
                zoom: parseFloat(stateRef.current.zoom.toFixed(2))
            }));
        }

        if (e.deltaX !== 0) {
            stateRef.current.scrollX += e.deltaX * 0.001;
            stateRef.current.scrollX = Math.max(-Math.PI, Math.min(Math.PI, stateRef.current.scrollX));
            setParams(prev => ({
                ...prev,
                scrollX: parseFloat(stateRef.current.scrollX.toFixed(3))
            }));
        }

        stateRef.current.isDirty = true;
    };

    // 向量工具函数
    const vec3Normalize = (v: Vec3): Vec3 => {
        const len = Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2);
        return len === 0 ? [0, 0, 0] : [v[0] / len, v[1] / len, v[2] / len];
    };
    const vec3Cross = (a: Vec3, b: Vec3): Vec3 => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];

    // WebGPU初始化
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

        // 画布适配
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

        // Uniform缓冲区（128字节对齐）
        const uniformBufferSize = 128;
        const uniformBuffer = device.createBuffer({
            size: uniformBufferSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        stateRef.current.uniformBuffer = uniformBuffer;

        // 着色器代码（核心：分形固定在原点，相机自由移动）
        const shaderCode = /* wgsl */`struct Uniforms {
    res: vec2f,              // 0-8
    rotation: vec2f,         // 8-16
    zoom: f32,               // 16-20
    cameraZ: f32,            // 20-24
    cameraPosX: f32,         // 24-28
    cameraPosY: f32,         // 28-32
    cameraPosZ: f32,         // 32-36
    scrollX: f32,            // 36-40
    fractalScale: f32,       // 40-44
    juliaCX: f32,            // 44-48
    juliaCY: f32,            // 48-52
    raymarchIter: f32,       // 52-56
    juliaIter: f32,          // 56-60
    time: f32,               // 60-64
    maxDistance: f32,        // 64-68
    aspect: f32,             // 68-72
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

struct JuliaResult {
    distance: f32,
    iter: i32,
};
fn julia_set_3d_de(p: vec3f) -> JuliaResult {
    var result: JuliaResult;
    result.iter = 0;
    let MAX_ITER = u32(uniforms.juliaIter);
    
    let scale_inv = 1.0 / uniforms.fractalScale;
    let scaled_pos = p * scale_inv;
    var q = vec4f(scaled_pos.x, scaled_pos.y, scaled_pos.z, 0.0);
    var c = vec4f(uniforms.juliaCX, uniforms.juliaCY, 0.0, 0.2);
    var dq = vec4f(1.0, 0.0, 0.0, 0.0);

    for (var i = 0u; i < MAX_ITER; i++) {
        result.iter = i32(i);
        dq = 2.0 * vec4f(
            q.x * dq.x - q.y * dq.y - q.z * dq.z - q.w * dq.w,
            q.x * dq.y + q.y * dq.x + q.z * dq.w - q.w * dq.z,
            q.x * dq.z + q.z * dq.x + q.w * dq.y - q.y * dq.w,
            q.x * dq.w + q.w * dq.x + q.y * dq.z - q.z * dq.y
        );

        q = vec4f(
            q.x * q.x - q.y * q.y - q.z * q.z - q.w * q.w,
            2.0 * q.x * q.y,
            2.0 * q.x * q.z,
            2.0 * q.x * q.w
        ) + c;

        let r2 = dot(q, q);
        if (r2 > 4.0) {
            break;
        }
    }

    let r = length(q);
    let dr = length(dq);
    // 修复1：DE值乘以缩放+偏移，保证拉远后数值足够大
    result.distance = (0.5 * r * log(r) / dr) * uniforms.fractalScale * 0.5 + 0.0000625;
    return result;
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
    var dir = normalize(rd); // 纯原始方向，无任何扭曲
    
    let MAX_ITER = i32(uniforms.raymarchIter);
    // 修复2：阈值随缩放动态调整，适配拉远场景
    let hitThreshold = 0.0005 * uniforms.fractalScale;
    let MAX_DISTANCE = uniforms.maxDistance;
    // 修复3：增加最小步长，防止DE值过小导致步进卡死
    let minStep = 0.0001;

    for (var i = 0; i < MAX_ITER; i++) {
        result.iter = i;
        if (result.distanceTraveled > MAX_DISTANCE) {
            break;
        }
        
        let jResult = julia_set_3d_de(position);
        let d = max(jResult.distance, minStep);
        
        if (d < hitThreshold) {
            result.isHit = true;
            break;
        }
        
        position += d * dir;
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
    // 正确的光线方向计算（相机→原点）
    let pixel = (in.uv * 2.0 - vec2f(1.0)) * vec2f(
        screenSize.x/screenSize.y, 1.0
    ) / uniforms.zoom;
    
    // 相机旋转矩阵（正确顺序）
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
    
    // 相机在世界空间，分形在原点
    let cameraPos = vec3f(uniforms.cameraPosX, uniforms.cameraPosY, uniforms.cameraPosZ);
    let rayDir = normalize((cameraRot * vec4f(pixel.x, pixel.y, uniforms.cameraZ, 0.0)).xyz);
    
    // 光线步进：相机→原点
    let marchResult = raymarch(cameraPos, rayDir);
    
    var color = vec3f(0.0);
    if (marchResult.isHit) {
        // 恢复你原本的上色逻辑 + 解决中心白色问题
        let iter_norm = f32(marchResult.iter) / f32(uniforms.raymarchIter);
       let d = distance(marchResult.collision, vec3f(0.0));
        //  let d = distance(marchResult.collision, vec3f(3.5)/2.0);
        let hue = d * 0.1 + iter_norm * 0.5; // 你原本的hue计算逻辑
          color = getColor(iter_norm, d);
    }
    
    return vec4f(color, 1.0);
}`;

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

        // 渲染循环
        const frame = () => {
            const {
                device, pipeline, bindGroup, uniformBuffer, context,
                rotationX, rotationY, zoom, cameraPos, keys,
                scrollX, fractalScale, juliaCX, juliaCY, raymarchIter, juliaIter, moveSpeed, cameraZ, maxDistance, isDirty
            } = stateRef.current;
            if (!device || !pipeline || !bindGroup || !uniformBuffer || !context || !canvas) {
                stateRef.current.animationId = requestAnimationFrame(frame);
                return;
            }

            const shouldRender = isDirty || Object.values(keys).some(v => v) || stateRef.current.isDragging;
            if (shouldRender) {
                // 相机移动计算（基于世界空间）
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
                setCameraPos({
                    x: parseFloat(newCameraPos[0].toFixed(2)),
                    y: parseFloat(newCameraPos[1].toFixed(2)),
                    z: parseFloat(newCameraPos[2].toFixed(2))
                });

                // Uniform数据（严格对齐）
                const aspect = canvas.width / canvas.height;
                const data = new Float32Array([
                    canvas.width, canvas.height,
                    rotationX, rotationY,
                    zoom,
                    cameraZ,
                    newCameraPos[0],
                    newCameraPos[1],
                    newCameraPos[2],
                    scrollX,
                    fractalScale,
                    juliaCX,
                    juliaCY,
                    raymarchIter,
                    juliaIter,
                    performance.now() / 1000,
                    maxDistance,
                    aspect,
                ]);
                device.queue.writeBuffer(uniformBuffer, 0, data);

                // 渲染指令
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
        statusEl.textContent = '纵向滚轮缩放 | 横向滚轮扭曲 | WASDQE移动 | 鼠标拖拽旋转（无形变）';
        requestAnimationFrame(frame);
    };

    // 生命周期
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

        handleRandomCC();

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

    // UI渲染
    return (
        <div style={{
            margin: 0, padding: 0, height: '100vh',
            background: '#000', color: '#ddd', fontFamily: 'system-ui',
            display: 'flex', flexDirection: 'column', overflow: 'hidden'
        }}>
            <div style={{
                padding: '0px 12px', background: '#111', borderBottom: '1px solid #222',
                display: 'flex', alignItems: 'center', gap: 16
            }}>
                <div>
                    <span style={{ fontWeight: 600 }}>Quaternion Julia Set 3D</span>
                    <span ref={statusElRef} style={{ marginLeft: 12, fontSize: 12, opacity: 0.8 }}>初始化中...</span>
                </div>
                <div style={{
                    fontSize: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    width: 380, // 外层容器固定宽度，整体不晃动
                    padding: '0 8px' // 内边距优化视觉
                }}>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 120px)', // 每个列固定120px宽度
                        gap: 10,
                        alignItems: 'center'
                    }}>
        <span style={{
            display: 'inline-block',
            width: '100%',
            textAlign: 'left', // 整体左对齐
            whiteSpace: 'nowrap', // 禁止换行
            overflow: 'hidden', // 极端情况数字超长时隐藏（可选）
            textOverflow: 'ellipsis' // 超长显示省略号（可选）
        }}>
            <span style={{ display: 'inline-block', width: 60 }}>缩放:</span> {/* 标签固定60px */}
            {params.zoom}
        </span>
                        <span style={{
                            display: 'inline-block',
                            width: '100%',
                            textAlign: 'left',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
            <span style={{ display: 'inline-block', width: 60 }}>旋转X:</span>
                            {params.rotationX}
        </span>
                        <span style={{
                            display: 'inline-block',
                            width: '100%',
                            textAlign: 'left',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
            <span style={{ display: 'inline-block', width: 60 }}>旋转Y:</span>
                            {params.rotationY}
        </span>
                    </div>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 120px)', // 和上一行列宽一致
                        gap: 10,
                        alignItems: 'center'
                    }}>
        <span style={{
            display: 'inline-block',
            width: '100%',
            textAlign: 'left',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
        }}>
            <span style={{ display: 'inline-block', width: 60 }}>相机X:</span>
            {cameraPos.x}
        </span>
                        <span style={{
                            display: 'inline-block',
                            width: '100%',
                            textAlign: 'left',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
            <span style={{ display: 'inline-block', width: 60 }}>相机Y:</span>
                            {cameraPos.y}
        </span>
                        <span style={{
                            display: 'inline-block',
                            width: '100%',
                            textAlign: 'left',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
            <span style={{ display: 'inline-block', width: 60 }}>相机Z:</span>
                            {cameraPos.z}
        </span>
                    </div>
                    <button
                        onClick={handleRandomCC}
                        style={{
                            padding: '4px 8px',
                            fontSize: 12,
                            backgroundColor: '#333',
                            color: '#fff',
                            border: '1px solid #555',
                            borderRadius: 4,
                            cursor: 'pointer',
                            marginTop: 4,
                            width: 'fit-content', // 按钮宽度自适应内容
                            alignSelf: 'flex-start' // 按钮左对齐，匹配整体风格
                        }}
                    >
                        随机生成Julia常数项
                    </button>
                </div>
                <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column', // 纵向排列多行
                    gap: 0, // 行与行之间的间距
                    padding: '0'
                }}>
                    {/* 第一行：镜头移速 分形缩放 射线Z值 光线步进迭代 */}
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'nowrap' }}>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>镜头移速: {moveSpeed.toFixed(4)}</label>
                            <input
                                type="range" min="0.001" max="0.1" step="0.001" value={moveSpeed}
                                onChange={handleMoveSpeedChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>分形缩放: {fractalScale.toFixed(2)}</label>
                            <input
                                type="range" min="0.1" max="5.0" step="0.01" value={fractalScale}
                                onChange={handleFractalScaleChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>射线Z值: {cameraZ.toFixed(2)}</label>
                            <input
                                type="range" min="0.1" max="5.0" step="0.01" value={cameraZ}
                                onChange={handleCameraZChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>光线步进迭代: {raymarchIter}</label>
                            <input
                                type="range" min="20" max="500" value={raymarchIter}
                                onChange={handleRaymarchIterChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                    </div>

                    {/* 第二行：Julia Cx Julia Cy Julia迭代 */}
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'nowrap' }}>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>Julia Cx: {juliaCX.toFixed(2)}</label>
                            <input
                                type="range" min="-1.5" max="1.5" step="0.01" value={juliaCX}
                                onChange={handleJuliaCXChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>Julia Cy: {juliaCY.toFixed(2)}</label>
                            <input
                                type="range" min="-1.5" max="1.5" step="0.01" value={juliaCY}
                                onChange={handleJuliaCYChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: 180 }}>
                            <label style={{ fontSize: 12, marginRight: 8 }}>Julia迭代: {juliaIter}</label>
                            <input
                                type="range" min="4" max="64" step="1" value={juliaIter}
                                onChange={handleJuliaIterChange}
                                style={{ width: '100%' }}
                            />
                        </div>
                    </div>
                </div>
            </div>
            <div style={{ flex: 1, background: '#000' }}>
                <canvas
                    ref={canvasRef}
                    onMouseDown={handleCanvasMouseDown}
                    onWheel={handleCanvasWheel}
                    style={{
                        width: '100%', height: '100%', display: 'block',
                        touchAction: 'none'
                    }}
                />
            </div>
        </div>
    );
};

export default QuaternionJuliaSet3D;