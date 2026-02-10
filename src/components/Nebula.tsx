import React, { useRef, useEffect, useState } from 'react';

// ===== 第一步：定义全局统一的初始值常量（新增4个分形参数的独立初始值）=====
const DEFAULT_PARAMS = {
    rotationX: 0.3,
    rotationY: 0.0,
    zoom: 1.0,
    panX: 0.0,
    panY: 0.0,
    clipVal: -2.0,
    mode: 0, // 这里保留默认值，初始化时会被随机值覆盖
    cameraDistance: 5.0,
    // 新增：4个分形参数的独立存储（对应4个mode）
    paramImC: 0.0,    // mode0: Im(c)
    paramReZ0: 0.0,   // mode1: Re(z0)
    paramImZ0: 0.0,   // mode2: Im(z0)
    paramReC: 0.0     // mode3: Re(c)
};

const Nebula: React.FC = () => {
    // ===== 1. DOM元素Ref =====
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const sliderRef = useRef<HTMLInputElement>(null);
    const sliderValueRef = useRef<HTMLSpanElement>(null);
    const clipSliderRef = useRef<HTMLInputElement>(null);
    const clipValueRef = useRef<HTMLSpanElement>(null);
    const modeSelectRef = useRef<HTMLSelectElement>(null);
    const statusElRef = useRef<HTMLSpanElement>(null);
    const sliderLabelRef = useRef<HTMLSpanElement>(null);

    // ===== 2. 状态管理（扩展为4个独立参数）=====
    // React响应式状态（用于UI展示）
    const [displayParams, setDisplayParams] = useState({ ...DEFAULT_PARAMS });

    // 非响应式状态（用于渲染逻辑）
    const stateRef = useRef({
        ...DEFAULT_PARAMS, // 引用统一常量，包含4个独立分形参数
        isDragging: false,
        isPanning: false,
        lastMouseX: 0,
        lastMouseY: 0,
        animationId: 0,
        device: null as GPUDevice | null,
        pipeline: null as GPURenderPipeline | null,
        bindGroup: null as GPUBindGroup | null,
        uniformBuffer: null as GPUBuffer | null,
        context: null as GPUCanvasContext | null,
        keys: {
            KeyW: false,
            KeyA: false,
            KeyS: false,
            KeyD: false,
            KeyQ: false,
            KeyE: false,
            Equal: false,
            Minus: false
        },
        isDirty: true // 脏检查标记
    });

    // Slider维度名称（对应4个mode）
    const sliderDimNames = ['Im(c)', 'Re(z0)', 'Im(z0)', 'Re(c)'];

    // ===== 辅助函数：根据当前mode获取/设置对应参数值 =====
    const getCurrentParamValue = (mode: number) => {
        const { paramImC, paramReZ0, paramImZ0, paramReC } = stateRef.current;
        switch (mode) {
            case 0: return paramImC;
            case 1: return paramReZ0;
            case 2: return paramImZ0;
            case 3: return paramReC;
            default: return 0.0;
        }
    };

    const setCurrentParamValue = (mode: number, value: number) => {
        const state = stateRef.current;
        switch (mode) {
            case 0: state.paramImC = value; break;
            case 1: state.paramReZ0 = value; break;
            case 2: state.paramImZ0 = value; break;
            case 3: state.paramReC = value; break;
        }
        state.isDirty = true;
    };

    // ===== 4. 事件处理函数（核心修复：模式切换和slider交互）=====
    const handleSliderInput = () => {
        if (!sliderRef.current || !sliderValueRef.current) return;
        const value = parseFloat(sliderRef.current.value);
        const currentMode = stateRef.current.mode;

        // 更新当前mode对应的参数值（而非共用的sliderVal）
        setCurrentParamValue(currentMode, value);

        // 更新UI显示
        sliderValueRef.current.textContent = value.toFixed(3);
        setDisplayParams(prev => ({
            ...prev,
            // 同步更新对应参数的显示值
            paramImC: currentMode === 0 ? value : prev.paramImC,
            paramReZ0: currentMode === 1 ? value : prev.paramReZ0,
            paramImZ0: currentMode === 2 ? value : prev.paramImZ0,
            paramReC: currentMode === 3 ? value : prev.paramReC
        }));
        stateRef.current.isDirty = true;
    };

    const handleClipSliderInput = () => {
        if (!clipSliderRef.current || !clipValueRef.current) return;
        const value = parseFloat(clipSliderRef.current.value);
        stateRef.current.clipVal = value;
        clipValueRef.current.textContent = value.toFixed(2);
        setDisplayParams(prev => ({ ...prev, clipVal: value }));
        stateRef.current.isDirty = true;
    };

    const handleModeChange = () => {
        if (!modeSelectRef.current || !sliderLabelRef.current || !sliderRef.current || !sliderValueRef.current) return;

        // 1. 获取新mode并更新状态
        const newMode = parseInt(modeSelectRef.current.value, 10);
        stateRef.current.mode = newMode;

        // 2. 获取新mode对应的参数原值
        const paramValue = getCurrentParamValue(newMode);

        // 3. 同步更新slider的DOM值和显示值（核心修复：显示对应参数的原值）
        sliderRef.current.value = paramValue.toString();
        sliderValueRef.current.textContent = paramValue.toFixed(3);

        // 4. 更新UI显示
        sliderLabelRef.current.textContent = sliderDimNames[newMode];
        setDisplayParams(prev => ({
            ...prev,
            mode: newMode,
            // 同步slider显示值（非必须，但保证状态一致）
            [['paramImC', 'paramReZ0', 'paramImZ0', 'paramReC'][newMode]]: paramValue
        }));
        stateRef.current.isDirty = true;
    };

    const handleRandomSlider = () => {
        if (!sliderRef.current || !sliderValueRef.current) return;
        const randomVal = parseFloat((Math.random() * 3 - 1.5).toFixed(3));
        const currentMode = stateRef.current.mode;

        // 更新当前mode对应的参数值为随机数
        setCurrentParamValue(currentMode, randomVal);

        // 更新DOM和UI
        sliderRef.current.value = randomVal.toString();
        sliderValueRef.current.textContent = randomVal.toFixed(3);
        setDisplayParams(prev => ({
            ...prev,
            [['paramImC', 'paramReZ0', 'paramImZ0', 'paramReC'][currentMode]]: randomVal
        }));
        stateRef.current.isDirty = true;
    };

    // ===== 重构核心：重置函数同步重置4个独立参数 =====
    const handleResetParams = () => {
        // 重置ref状态：保留非参数属性，覆盖参数属性
        stateRef.current = {
            ...stateRef.current,
            ...DEFAULT_PARAMS, // 直接用统一常量，包含4个独立分形参数
            isDragging: false,
            isPanning: false,
            isDirty: true
        };

        // 重置DOM显示
        if (sliderRef.current) sliderRef.current.value = getCurrentParamValue(DEFAULT_PARAMS.mode).toString();
        if (sliderValueRef.current) sliderValueRef.current.textContent = getCurrentParamValue(DEFAULT_PARAMS.mode).toFixed(3);
        if (clipSliderRef.current) clipSliderRef.current.value = DEFAULT_PARAMS.clipVal.toString();
        if (clipValueRef.current) clipValueRef.current.textContent = DEFAULT_PARAMS.clipVal.toFixed(2);
        if (modeSelectRef.current) modeSelectRef.current.value = DEFAULT_PARAMS.mode.toString();
        if (sliderLabelRef.current) sliderLabelRef.current.textContent = sliderDimNames[DEFAULT_PARAMS.mode];
        if (canvasRef.current) canvasRef.current.style.cursor = 'grab';

        // 重置React响应式状态
        setDisplayParams({ ...DEFAULT_PARAMS });
    };

    const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        stateRef.current.lastMouseX = e.clientX - rect.left;
        stateRef.current.lastMouseY = e.clientY - rect.top;

        if (e.button === 0) {
            stateRef.current.isDragging = true;
            canvasRef.current.style.cursor = 'grabbing';
        } else if (e.button === 2) {
            stateRef.current.isPanning = true;
            canvasRef.current.style.cursor = 'move';
        }
        e.preventDefault();
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
        if (!canvasRef.current) return;
        if (e.button === 0) {
            stateRef.current.isDragging = false;
        } else if (e.button === 2) {
            stateRef.current.isPanning = false;
        }
        if (!stateRef.current.isDragging && !stateRef.current.isPanning) {
            canvasRef.current.style.cursor = 'grab';
        }
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
        if (!canvasRef.current) return;
        const { isDragging, isPanning, lastMouseX, lastMouseY } = stateRef.current;
        if (!isDragging && !isPanning) return;

        const rect = canvasRef.current.getBoundingClientRect();
        const dx = (e.clientX - rect.left) - lastMouseX;
        const dy = (e.clientY - rect.top) - lastMouseY;

        stateRef.current.lastMouseX = e.clientX - rect.left;
        stateRef.current.lastMouseY = e.clientY - rect.top;

        if (isDragging) {
            stateRef.current.rotationY -= dx * 0.003;
            stateRef.current.rotationX += dy * 0.003;
            stateRef.current.rotationX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, stateRef.current.rotationX));

            setDisplayParams(prev => ({
                ...prev,
                rotationX: parseFloat(stateRef.current.rotationX.toFixed(3)),
                rotationY: parseFloat(stateRef.current.rotationY.toFixed(3))
            }));
            stateRef.current.isDirty = true;
        } else if (isPanning) {
            const panSpeed = 0.002 / stateRef.current.zoom;
            stateRef.current.panX -= dx * panSpeed;
            stateRef.current.panY += dy * panSpeed;

            setDisplayParams(prev => ({
                ...prev,
                panX: parseFloat(stateRef.current.panX.toFixed(4)),
                panY: parseFloat(stateRef.current.panY.toFixed(4))
            }));
            stateRef.current.isDirty = true;
        }
    };

    const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        e.stopPropagation();

        const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
        stateRef.current.zoom *= zoomFactor;
        stateRef.current.zoom = Math.max(0.1, Math.min(10.0, stateRef.current.zoom));

        setDisplayParams(prev => ({
            ...prev,
            zoom: parseFloat(stateRef.current.zoom.toFixed(2))
        }));
        stateRef.current.isDirty = true;
    };

    const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
        e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code in stateRef.current.keys) {
            stateRef.current.keys[e.code as keyof typeof stateRef.current.keys] = true;
            e.preventDefault();
            stateRef.current.isDirty = true;
        }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code in stateRef.current.keys) {
            stateRef.current.keys[e.code as keyof typeof stateRef.current.keys] = false;
        }
    };

    // ===== WS速度翻倍（系数0.2）=====
    const handleKeyboardInput = () => {
        const { keys, zoom, panX, panY, cameraDistance } = stateRef.current;
        const moveSpeed = 0.1 / zoom;
        const zoomSpeed = 0.1;
        let updated = false;

        let newPanX = panX;
        let newPanY = panY;
        let newCameraDistance = cameraDistance;
        let newZoom = zoom;

        if (keys.KeyW) {
            newCameraDistance = Math.max(1.0, newCameraDistance - moveSpeed * 0.2);
            updated = true;
        }
        if (keys.KeyS) {
            newCameraDistance = Math.min(20.0, newCameraDistance + moveSpeed * 0.2);
            updated = true;
        }
        if (keys.KeyA) {
            newPanX -= moveSpeed * 0.1;
            updated = true;
        }
        if (keys.KeyD) {
            newPanX += moveSpeed * 0.1;
            updated = true;
        }
        if (keys.KeyQ) {
            newPanY += moveSpeed * 0.1;
            updated = true;
        }
        if (keys.KeyE) {
            newPanY -= moveSpeed * 0.1;
            updated = true;
        }
        if (keys.Equal) {
            newZoom = Math.min(10.0, newZoom * (1 + zoomSpeed));
            newCameraDistance = Math.max(1.0, newCameraDistance * (1 - zoomSpeed * 0.5));
            updated = true;
        }
        if (keys.Minus) {
            newZoom = Math.max(0.1, newZoom / (1 + zoomSpeed));
            newCameraDistance = Math.min(20.0, newCameraDistance / (1 - zoomSpeed * 0.5));
            updated = true;
        }

        if (updated) {
            stateRef.current.panX = newPanX;
            stateRef.current.panY = newPanY;
            stateRef.current.cameraDistance = newCameraDistance;
            stateRef.current.zoom = newZoom;
            setDisplayParams(prev => ({
                ...prev,
                panX: parseFloat(newPanX.toFixed(4)),
                panY: parseFloat(newPanY.toFixed(4)),
                cameraDistance: parseFloat(newCameraDistance.toFixed(2)),
                zoom: parseFloat(newZoom.toFixed(2))
            }));
            stateRef.current.isDirty = true;
        }
    };

    // ===== 5. WebGPU初始化（核心修改：传递当前mode对应的参数值）=====
    const initWebGPU = async () => {
        const canvas = canvasRef.current;
        const statusEl = statusElRef.current;
        if (!canvas || !statusEl) return;

        if (!('gpu' in navigator)) {
            statusEl.textContent = '❌ WebGPU not supported (use Chrome/Edge 113+)';
            return;
        }

        try {
            const adapter = await navigator.gpu.requestAdapter();
            if (!adapter) {
                statusEl.textContent = '❌ Failed to get GPU adapter';
                return;
            }

            const device = await adapter.requestDevice();
            const context = canvas.getContext('webgpu') as GPUCanvasContext;
            const format = navigator.gpu.getPreferredCanvasFormat();

            const resizeCanvas = () => {
                if (!canvas || !context) return;
                const dpr = window.devicePixelRatio || 1;
                const rect = canvas.getBoundingClientRect();
                canvas.width = Math.floor(rect.width * dpr);
                canvas.height = Math.floor(rect.height * dpr);
                context.configure({ device, format, alphaMode: 'opaque' });
                stateRef.current.isDirty = true;
            };

            window.addEventListener('resize', resizeCanvas);
            resizeCanvas();

            const uniformBufferSize = 13 * 4;
            const uniformBuffer = device.createBuffer({
                size: uniformBufferSize,
                usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
            });

            const shaderCode = /* wgsl */`
struct Uniforms {
  data1 : vec4<f32>, // res.x, res.y, slider, zoom
  data2 : vec4<f32>, // mode, rotationX, rotationY, clipDist
  data3 : vec4<f32>, // panX, panY, cameraDistance, (unused)
};
@group(0) @binding(0) var<uniform> uniforms : Uniforms;

struct VSOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) uv      : vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid : u32) -> VSOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -3.0),
    vec2<f32>( 3.0,  1.0),
    vec2<f32>(-1.0,  1.0)
  );
  var out : VSOut;
  let p = positions[vid];
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = 0.5 * (p + vec2<f32>(1.0, 1.0));
  return out;
}

fn getResolution() -> vec2<f32> {
  return uniforms.data1.xy;
}

fn getSlider() -> f32 {
  return uniforms.data1.z;
}

fn getZoom() -> f32 {
  return uniforms.data1.w;
}

fn getRotationX() -> f32 {
  return uniforms.data2.y;
}

fn getRotationY() -> f32 {
  return uniforms.data2.z;
}

fn getClipDist() -> f32 {
  return uniforms.data2.w;
}

fn getMode() -> i32 {
  return i32(uniforms.data2.x);
}

fn getPan() -> vec2<f32> {
  return uniforms.data3.xy;
}

fn getCameraDistance() -> f32 {
  return uniforms.data3.z;
}

fn c_mul(a: vec2<f32>, b: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

fn c_len2(z: vec2<f32>) -> f32 {
  return dot(z,z);
}

struct FractalMap {
    z0 : vec2<f32>,
    c  : vec2<f32>,
};

fn map_to_fractal(p: vec3<f32>, mode: i32, slider: f32) -> FractalMap {
  var result: FractalMap;

  if (mode == 0) {
    result.z0 = vec2<f32>(p.x, p.y);
    result.c  = vec2<f32>(p.z, slider);
  } else if (mode == 1) {
    result.z0 = vec2<f32>(slider, p.z);
    result.c  = vec2<f32>(p.x, p.y);
  } else if (mode == 2) {
    result.z0 = vec2<f32>(p.x, slider);
    result.c  = vec2<f32>(p.y, p.z);
  } else {
    result.z0 = vec2<f32>(p.x, p.y);
    result.c  = vec2<f32>(slider, p.z);
  }

  return result;
}

fn fractal_distance(p: vec3<f32>, mode: i32, slider: f32) -> f32 {
  let mp = map_to_fractal(p, mode, slider);
  var z  = mp.z0;
  let c  = mp.c;

  let maxIter : i32 = 100;
  let bailout : f32 = 8.0;
  let bailout2 = bailout * bailout;

  var dz = vec2<f32>(0.0, 0.0);
  var escaped = false;
  var iEsc : i32 = maxIter;

  for (var i: i32 = 0; i < maxIter; i = i + 1) {
    let oldz = z;
    let olddz = dz;

    z = clamp(z, vec2<f32>(-1e3, -1e3), vec2<f32>(1e3, 1e3));
    dz = clamp(dz, vec2<f32>(-1e3, -1e3), vec2<f32>(1e3, 1e3));

    let zx2 = oldz.x*oldz.x - oldz.y*oldz.y + c.x;
    let zy2 = 2.0*oldz.x*oldz.y + c.y;
    z = vec2<f32>(zx2, zy2);

    let dx = 2.0*(oldz.x*olddz.x - oldz.y*olddz.y) + 1.0;
    let dy = 2.0*(oldz.x*olddz.y + oldz.y*olddz.x);
    dz = vec2<f32>(dx, dy);

    let r2 = c_len2(z);
    if (r2 > bailout2) {
      escaped = true;
      iEsc = i;
      break;
    }
  }

  if (!escaped) {
    return 0.0;
  }

  let r = length(z);
  let dr = max(length(dz), 1e-3);
  let de = 0.5 * log(r) * r / dr;

  return clamp(de, 1e-6, 1.0);
}

fn get_escape_time(p: vec3<f32>, mode: i32, slider: f32) -> f32 {
  let mp = map_to_fractal(p, mode, slider);
  var z = mp.z0;
  let c = mp.c;

  let maxIter: i32 = 80;
  let bailout: f32 = 8.0;
  let bailout2 = bailout * bailout;

  for (var i: i32 = 0; i < maxIter; i = i + 1) {
    let zx2 = z.x * z.x - z.y * z.y + c.x;
    let zy2 = 2.0 * z.x * z.y + c.y;
    z = vec2<f32>(zx2, zy2);

    let r2 = c_len2(z);
    if (r2 > bailout2) {
      let log_zn = log(r2) * 0.5;
      let nu = log(log_zn / log(bailout)) / log(2.0);
      let smooth_i = f32(i) + 1.0 - nu;
      return smooth_i / f32(maxIter);
    }
  }

  return 1.0;
}

fn estimate_normal(p: vec3<f32>, mode: i32, slider: f32, zoom: f32) -> vec3<f32> {
  let eps = 0.001 / zoom;
  let dx = fractal_distance(p + vec3<f32>(eps, 0.0, 0.0), mode, slider)
         - fractal_distance(p - vec3<f32>(eps, 0.0, 0.0), mode, slider);
  let dy = fractal_distance(p + vec3<f32>(0.0, eps, 0.0), mode, slider)
         - fractal_distance(p - vec3<f32>(0.0, eps, 0.0), mode, slider);
  let dz = fractal_distance(p + vec3<f32>(0.0, 0.0, eps), mode, slider)
         - fractal_distance(p - vec3<f32>(0.0, 0.0, eps), mode, slider);
  return normalize(vec3<f32>(dx, dy, dz));
}

fn soft_shadow(origin: vec3<f32>, lightDir: vec3<f32>, mode: i32, slider: f32) -> f32 {
  var t = 0.02;
  let maxT: f32 = 4.0;
  var res: f32 = 1.0;
  let k: f32 = 16.0;

  for (var i: i32 = 0; i < 40; i = i + 1) {
    let p = origin + lightDir * t;
    let d = fractal_distance(p, mode, slider);
    if (d < 0.001) {
      return 0.0;
    }
    res = min(res, k * d / t);
    t = t + clamp(d, 0.01, 0.2);
    if (t > maxT) {
      break;
    }
  }
  return clamp(res, 0.0, 1.0);
}

fn ambient_occlusion(p: vec3<f32>, n: vec3<f32>, mode: i32, slider: f32) -> f32 {
  var occ: f32 = 0.0;
  let steps: i32 = 4;
  let stepSize: f32 = 0.1;
  for (var i: i32 = 1; i <= steps; i = i + 1) {
    let t = f32(i) * stepSize;
    let sampleP = p + n * t;
    let d = fractal_distance(sampleP, mode, slider);
    occ = occ + (t - d);
  }
  occ = occ / f32(steps);
  return clamp(1.0 - 1.5 * occ, 0.0, 1.0);
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let res = getResolution();
  let slider = getSlider();
  let zoom = getZoom();
  let rotX = getRotationX();
  let rotY = getRotationY();
  let clipDist = getClipDist();
  let mode = getMode();
  let pan = getPan();
  let camDistance = getCameraDistance();

  let uv = (in.uv * 2.0 - vec2<f32>(1.0, 1.0));
  let aspect = res.x / res.y;

  let sinP = sin(rotX);
  let cosP = cos(rotX);
  let sinY = sin(rotY);
  let cosY = cos(rotY);

  let camPos = vec3<f32>(
    camDistance * cosP * sinY,
    camDistance * sinP,
    camDistance * cosP * cosY
  );

  let forward = normalize(-camPos);
  let right = vec3<f32>(cosY, 0.0, -sinY);
  let up = cross(right, forward);

  let fov = 45.0 * 3.14159 / 180.0;
  let tanFov = tan(0.5 * fov);

  var rd = normalize(
    forward +
    uv.x * aspect * tanFov * right +
    uv.y * tanFov * up
  );

  let maxDist: f32 = 40.0;
  let maxSteps: i32 = i32(400.0 + 200.0 * min(zoom, 5.0));
  let hitEps: f32 = 0.00025 / zoom;
  let minStep: f32 = 0.00025 / zoom;

  let boxSize: f32 = 6.0;
  let boxMin = vec3<f32>(-boxSize);
  let boxMax = vec3<f32>(boxSize);
  let invRd = 1.0 / rd;
  let t1 = (boxMin - camPos) * invRd;
  let t2 = (boxMax - camPos) * invRd;
  let tMin = min(t1, t2);
  let tMax = max(t1, t2);
  let tEnter = max(max(tMin.x, tMin.y), tMin.z);
  let tExit = min(min(tMax.x, tMax.y), tMax.z);

  var t: f32 = max(0.0, tEnter - 0.01);

  var hit = false;
  var hitPos = vec3<f32>(0.0);

  if (tEnter > tExit || tExit < 0.0) {
    let bg = 0.1 + 0.3 * uv.y;
    return vec4<f32>(vec3<f32>(bg), 1.0);
  }

  let scaledClipDist = clipDist;

  for (var i: i32 = 0; i < maxSteps; i = i + 1) {
    let p = camPos + rd * t;

    let clipTest = dot(p, forward);
    if (clipTest < scaledClipDist) {
      let clipDistVal = (scaledClipDist - clipTest) / dot(rd, forward);
      t = t + max(clipDistVal * 0.5, minStep);
      if (t > tExit || t > maxDist) {
        break;
      }
      continue;
    }

    let pScaled = p / zoom + right * pan.x + up * pan.y;
    let de = fractal_distance(pScaled, mode, slider) * zoom;

    let stepSize = max(de * 0.3, minStep);
    
    if (de < hitEps) {
      let backtrack = t - stepSize * 0.5;
      let pBack = camPos + rd * backtrack;
      let pBackScaled = pBack / zoom + right * pan.x + up * pan.y;
      let deBack = fractal_distance(pBackScaled, mode, slider) * zoom;
      if (deBack < hitEps) {
        hit = true;
        hitPos = pBack;
        break;
      }
    }

    if (de < hitEps) {
      hit = true;
      hitPos = p;
      break;
    }

    t = t + stepSize;

    if (t > tExit || t > maxDist) {
      break;
    }
  }

  if (!hit) {
    let bg = 0.1 + 0.3 * uv.y;
    return vec4<f32>(vec3<f32>(bg), 1.0);
  }

  let hitPosScaled = hitPos / zoom + right * pan.x + up * pan.y;
  let n = estimate_normal(hitPosScaled, mode, slider, zoom);

  let viewDir = normalize(camPos - hitPos);
  let lightDir = normalize(viewDir + up * 0.3);
  let diff = max(dot(n, lightDir), 0.0);
  let halfDir = normalize(lightDir + viewDir);
  let spec = pow(max(dot(n, halfDir), 0.0), 40.0);

  let sh = soft_shadow(hitPosScaled + n * 0.01 / zoom, lightDir, mode, slider);
  let ao = ambient_occlusion(hitPosScaled, n, mode, slider);

  let escapeTime = get_escape_time(hitPosScaled, mode, slider);

  let t_color = escapeTime;
  let baseColor = vec3<f32>(
    0.5 + 0.5 * cos(6.28318 * (t_color + 0.0)),
    0.5 + 0.5 * cos(6.28318 * (t_color + 0.33)),
    0.5 + 0.5 * cos(6.28318 * (t_color + 0.67))
  );

  let ambient = 0.35 * ao;
  let diffuse = 1.0 * diff * sh;
  let specular = 0.6 * spec * sh;

  var color = baseColor * (ambient + diffuse) + vec3<f32>(1.0, 0.95, 0.9) * specular;
  color = clamp(color, vec3<f32>(0.0), vec3<f32>(1.0));
  color = pow(color, vec3<f32>(0.9));

  return vec4<f32>(color, 1.0);
}
            `;

            const module = device.createShaderModule({ code: shaderCode });
            const pipeline = device.createRenderPipeline({
                layout: 'auto',
                vertex: { module, entryPoint: 'vs_main' },
                fragment: { module, entryPoint: 'fs_main', targets: [{ format }] },
                primitive: { topology: 'triangle-list' },
            });

            const bindGroup = device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
            });

            stateRef.current.device = device;
            stateRef.current.pipeline = pipeline;
            stateRef.current.bindGroup = bindGroup;
            stateRef.current.uniformBuffer = uniformBuffer;
            stateRef.current.context = context;

            const frame = () => {
                handleKeyboardInput();

                const {
                    device, pipeline, bindGroup, uniformBuffer, context,
                    mode, rotationX, rotationY, clipVal, panX, panY, cameraDistance, zoom,
                    isDirty
                } = stateRef.current;

                if (!device || !pipeline || !bindGroup || !uniformBuffer || !context || !canvas) {
                    stateRef.current.animationId = requestAnimationFrame(frame);
                    return;
                }

                if (isDirty) {
                    // 核心修改：获取当前mode对应的参数值，而非旧的sliderVal
                    const sliderVal = getCurrentParamValue(mode);

                    const data = new Float32Array([
                        canvas.width, canvas.height, sliderVal, zoom,
                        mode, rotationX, rotationY, clipVal,
                        panX, panY, cameraDistance, 0.0, 0.0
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

                    stateRef.current.isDirty = false;
                }

                stateRef.current.animationId = requestAnimationFrame(frame);
            };

            statusEl.textContent = '✅ WebGPU OK | 左键旋转 | 右键平移 | 滚轮缩放 | W前进 S后退 A左 D右 Q上 E下 | +/-缩放';
            requestAnimationFrame(frame);
        } catch (err) {
            if (statusEl) {
                statusEl.textContent = `❌ WebGPU Error: ${(err as Error).message}`;
            }
            console.error('WebGPU初始化失败:', err);
        }
    };

    // ===== 6. 生命周期管理（核心新增：初始化时随机选mode）=====
    useEffect(() => {
        // 第一步：生成0-3的随机mode
        const randomMode = Math.floor(Math.random() * 4); // 0、1、2、3 随机选一个

        // 第二步：更新stateRef和displayParams的mode值
        stateRef.current.mode = randomMode;
        setDisplayParams(prev => ({ ...prev, mode: randomMode }));

        // 第三步：获取随机mode对应的参数值，初始化DOM显示
        const randomModeParamValue = getCurrentParamValue(randomMode);
        if (sliderRef.current) sliderRef.current.value = randomModeParamValue.toString();
        if (sliderValueRef.current) sliderValueRef.current.textContent = randomModeParamValue.toFixed(3);
        if (clipSliderRef.current) clipSliderRef.current.value = DEFAULT_PARAMS.clipVal.toString();
        if (clipValueRef.current) clipValueRef.current.textContent = DEFAULT_PARAMS.clipVal.toFixed(2);
        if (modeSelectRef.current) modeSelectRef.current.value = randomMode.toString(); // 同步下拉框选中随机mode
        if (sliderLabelRef.current) sliderLabelRef.current.textContent = sliderDimNames[randomMode]; // 同步slider标签
        if (canvasRef.current) canvasRef.current.style.cursor = 'grab';

        // 第四步：标记为脏数据，触发渲染更新
        stateRef.current.isDirty = true;

        window.addEventListener('mouseup', handleWindowMouseUp);
        window.addEventListener('mousemove', handleWindowMouseMove);
        window.addEventListener('keydown', handleKeyDown, { passive: false });
        window.addEventListener('keyup', handleKeyUp);

        initWebGPU();

        handleRandomSlider();

        return () => {
            cancelAnimationFrame(stateRef.current.animationId);
            window.removeEventListener('mouseup', handleWindowMouseUp);
            window.removeEventListener('mousemove', handleWindowMouseMove);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);

            if (stateRef.current.device) {
                stateRef.current.device.destroy();
            }
        };
    }, []);

    // ===== 7. UI渲染（按钮位置保持之前的修改）=====
    return (
        <div style={{
            margin: 0,
            padding: 0,
            height: '100vh',
            background: '#000',
            color: '#ddd',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
        }}>
            <div style={{
                padding: '8px 12px',
                background: '#111',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                fontSize: '13px',
                borderBottom: '1px solid #222',
                flexWrap: 'wrap'
            }}>
                <div style={{ minWidth: '200px' }}>
                    <span style={{ fontWeight: 600 }}>4D Fractal Slice (Nebula)</span>
                    <span
                        ref={statusElRef}
                        style={{ marginLeft: '8px', fontSize: '11px', opacity: 0.8 }}
                    >Initializing WebGPU…</span>
                </div>

                {/* Slice Mode容器：包含下拉框 + 下方的按钮组 */}
                <div style={{ minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>
                        <span style={{ fontWeight: 500, marginRight: '6px' }}>Slice Mode:</span>
                        <select
                            ref={modeSelectRef}
                            onChange={handleModeChange}
                            style={{
                                background: '#222',
                                color: '#eee',
                                border: '1px solid #444',
                                borderRadius: '4px',
                                padding: '3px 6px',
                                fontSize: '12px'
                            }}
                        >
                            <option value="0">x: Re(z0), y: Im(z0), z: Re(c), slider: Im(c)</option>
                            <option value="1">x: Re(c), y: Im(c), z: Im(z0), slider: Re(z0)</option>
                            <option value="2">x: Re(z0), y: Re(c), z: Im(c), slider: Im(z0)</option>
                            <option value="3">x: Re(z0), y: Im(z0), z: Im(c), slider: Re(c)</option>
                        </select>
                    </div>
                    {/* 按钮组：移到Slice Mode下拉框下方 */}
                    <div style={{ display: 'flex', gap: '8px', paddingLeft: '0px' }}>
                        <button
                            onClick={handleRandomSlider}
                            style={{
                                padding: '4px 8px',
                                fontSize: '12px',
                                backgroundColor: '#333',
                                color: '#fff',
                                border: '1px solid #555',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                transition: 'background-color 0.2s'
                            }}
                            onMouseOver={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#444'}
                            onMouseOut={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#333'}
                        >
                            随机Slider值
                        </button>
                        <button
                            onClick={handleResetParams}
                            style={{
                                padding: '4px 8px',
                                fontSize: '12px',
                                backgroundColor: '#333',
                                color: '#fff',
                                border: '1px solid #555',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                transition: 'background-color 0.2s'
                            }}
                            onMouseOver={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#444'}
                            onMouseOut={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#333'}
                        >
                            重置所有参数
                        </button>
                    </div>
                </div>

                <div style={{ minWidth: '300px', flex: 1 }}>
                    <span ref={sliderLabelRef} style={{ fontWeight: 500, marginRight: '6px' }}>Im(c)</span>
                    <input
                        ref={sliderRef}
                        type="range"
                        min="-1.5"
                        max="1.5"
                        step="0.001"
                        value={getCurrentParamValue(displayParams.mode)}
                        onChange={handleSliderInput}
                        style={{ width: 'calc(100% - 80px)', verticalAlign: 'middle' }}
                    />
                    <span ref={sliderValueRef} style={{ marginLeft: '6px', minWidth: '60px', display: 'inline-block' }}>0.000</span>
                </div>

                <div style={{ minWidth: '300px', flex: 1 }}>
                    <span style={{ fontWeight: 500, marginRight: '6px' }}>Clip:</span>
                    <input
                        ref={clipSliderRef}
                        type="range"
                        min="-6.0"
                        max="3.0"
                        step="0.01"
                        value={displayParams.clipVal}
                        onChange={handleClipSliderInput}
                        style={{ width: 'calc(100% - 80px)', verticalAlign: 'middle' }}
                    />
                    <span ref={clipValueRef} style={{ marginLeft: '6px', minWidth: '60px', display: 'inline-block' }}>-2.00</span>
                </div>

                {/* 调整后的参数显示区域：两行布局 + 固定label */}
                <div style={{
                    minWidth: '250px',
                    fontSize: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px' // 两行之间的间距
                }}>
                    {/* 第一行：放旋转X、旋转Y、缩放 */}
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                        {/* 旋转X - 固定label宽度 */}
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{
                                display: 'inline-block',
                                width: '50px', // 固定label宽度
                                textAlign: 'right',
                                marginRight: '4px'
                            }}>旋转X:</span>
                            <span style={{ minWidth: '60px' }}>{displayParams.rotationX}</span>
                        </div>
                        {/* 旋转Y - 固定label宽度 */}
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{
                                display: 'inline-block',
                                width: '50px',
                                textAlign: 'right',
                                marginRight: '4px'
                            }}>旋转Y:</span>
                            <span style={{ minWidth: '60px' }}>{displayParams.rotationY}</span>
                        </div>
                        {/* 缩放 - 固定label宽度 */}
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{
                                display: 'inline-block',
                                width: '50px',
                                textAlign: 'right',
                                marginRight: '4px'
                            }}>缩放:</span>
                            <span style={{ minWidth: '60px' }}>{displayParams.zoom}</span>
                        </div>
                    </div>

                    {/* 第二行：放相机距离、平移XY */}
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                        {/* 相机距离 - 固定label宽度 */}
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{
                                display: 'inline-block',
                                width: '50px',
                                textAlign: 'right',
                                marginRight: '4px'
                            }}>相机距离:</span>
                            <span style={{ minWidth: '60px' }}>{displayParams.cameraDistance}</span>
                        </div>
                        {/* 平移XY - 固定label宽度 */}
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span style={{
                                display: 'inline-block',
                                width: '50px',
                                textAlign: 'right',
                                marginRight: '4px'
                            }}>平移XY:</span>
                            <span style={{ minWidth: '80px' }}>{displayParams.panX}/{displayParams.panY}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div style={{
                flex: 1,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                background: '#000'
            }}>
                <canvas
                    ref={canvasRef}
                    onMouseDown={handleCanvasMouseDown}
                    onWheel={handleCanvasWheel}
                    onContextMenu={handleCanvasContextMenu}
                    style={{
                        border: '1px solid #222',
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        cursor: 'grab',
                        touchAction: 'none'
                    }}
                />
            </div>
        </div>
    );
};

export default Nebula;