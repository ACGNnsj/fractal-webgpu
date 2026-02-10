import React, { useState } from 'react';
// 引入你的分形组件（这里先引入Nebula，另外两个做占位）
import Nebula from './Nebula';
import Mandelbulb from "./Mandelbulb.tsx";
import QuaternionJuliaSet3D from "./QuaternionJuliaSet3D.tsx"; // 确保路径和你的文件一致

// 核心统合页面组件
const FractalGallery: React.FC = () => {
    // 管理当前选中的分形类型
    const [activeFractal, setActiveFractal] = useState<'nebula' | 'mandelbrot' | 'julia'>('nebula');

    // 渲染当前选中的分形组件
    const renderActiveFractal = () => {
        switch (activeFractal) {
            case 'nebula':
                return <Nebula />;
            case 'mandelbrot':
                return <Mandelbulb />;
            case 'julia':
                return <QuaternionJuliaSet3D />;
            default:
                return <Nebula />;
        }
    };

    return (
        <div style={{
            margin: 0,
            padding: 0,
            height: '100vh',
            width: '100vw',
            overflow: 'hidden',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
            display: 'flex',
            flexDirection: 'column'
        }}>
            {/* 顶部导航栏 */}
            <nav style={{
                background: '#1a1a1a',
                borderBottom: '1px solid #333',
                padding: '0 12px',
                height: '44px',
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                zIndex: 100
            }}>
                <div style={{
                    fontSize: '18px',
                    fontWeight: 600,
                    color: '#fff',
                    marginRight: '30px'
                }}>
                    分形可视化画廊
                </div>
                {/* 导航选项 */}
                <div style={{ display: 'flex', gap: '1px' }}>
                    <button
                        onClick={() => setActiveFractal('nebula')}
                        style={{
                            padding: '0 20px',
                            height: '100%',
                            background: activeFractal === 'nebula' ? '#2d2d2d' : 'transparent',
                            color: activeFractal === 'nebula' ? '#4fc3f7' : '#ccc',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: activeFractal === 'nebula' ? 500 : 400,
                            transition: 'all 0.2s ease'
                        }}
                        onMouseOver={(e) => {
                            if (activeFractal !== 'nebula') {
                                (e.target as HTMLButtonElement).style.color = '#fff';
                                (e.target as HTMLButtonElement).style.background = '#252525';
                            }
                        }}
                        onMouseOut={(e) => {
                            if (activeFractal !== 'nebula') {
                                (e.target as HTMLButtonElement).style.color = '#ccc';
                                (e.target as HTMLButtonElement).style.background = 'transparent';
                            }
                        }}
                    >
                        4D星云分形 (Nebula)
                    </button>
                    <button
                        onClick={() => setActiveFractal('mandelbrot')}
                        style={{
                            padding: '0 20px',
                            height: '100%',
                            background: activeFractal === 'mandelbrot' ? '#2d2d2d' : 'transparent',
                            color: activeFractal === 'mandelbrot' ? '#4fc3f7' : '#ccc',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: activeFractal === 'mandelbrot' ? 500 : 400,
                            transition: 'all 0.2s ease'
                        }}
                        onMouseOver={(e) => {
                            if (activeFractal !== 'mandelbrot') {
                                (e.target as HTMLButtonElement).style.color = '#fff';
                                (e.target as HTMLButtonElement).style.background = '#252525';
                            }
                        }}
                        onMouseOut={(e) => {
                            if (activeFractal !== 'mandelbrot') {
                                (e.target as HTMLButtonElement).style.color = '#ccc';
                                (e.target as HTMLButtonElement).style.background = 'transparent';
                            }
                        }}
                    >
                        曼德博集合 (Mandelbrot)
                    </button>
                    <button
                        onClick={() => setActiveFractal('julia')}
                        style={{
                            padding: '0 20px',
                            height: '100%',
                            background: activeFractal === 'julia' ? '#2d2d2d' : 'transparent',
                            color: activeFractal === 'julia' ? '#4fc3f7' : '#ccc',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: activeFractal === 'julia' ? 500 : 400,
                            transition: 'all 0.2s ease'
                        }}
                        onMouseOver={(e) => {
                            if (activeFractal !== 'julia') {
                                (e.target as HTMLButtonElement).style.color = '#fff';
                                (e.target as HTMLButtonElement).style.background = '#252525';
                            }
                        }}
                        onMouseOut={(e) => {
                            if (activeFractal !== 'julia') {
                                (e.target as HTMLButtonElement).style.color = '#ccc';
                                (e.target as HTMLButtonElement).style.background = 'transparent';
                            }
                        }}
                    >
                        朱利亚集合 (Julia)
                    </button>
                </div>
            </nav>

            {/* 分形组件展示区域（占满剩余高度） */}
            <div style={{
                flex: 1,
                width: '100%',
                overflow: 'hidden'
            }}>
                {renderActiveFractal()}
            </div>
        </div>
    );
};

export default FractalGallery;