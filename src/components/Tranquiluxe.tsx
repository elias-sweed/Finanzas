"use client";
import { Renderer, Triangle, Program, Color, Mesh } from "ogl";
import React, { useRef, useEffect } from "react";

const vert = `
attribute vec2 uv;
attribute vec2 position;

varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position, 0, 1);
}
`;

// Palette: negro intenso -> rojo vino -> dorado
const frag = `
precision highp float;

uniform float uTime;
uniform vec3 uResolution;

varying vec2 vUv;

float rand(vec2 n) {
    return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
}

float noise(vec2 p){
    vec2 ip = floor(p);
    vec2 u = fract(p);
    u = u*u*(3.0-2.0*u);

    float res = mix(
    mix(rand(ip),rand(ip+vec2(1.0,0.0)),u.x),
    mix(rand(ip+vec2(0.0,1.0)),rand(ip+vec2(1.0,1.0)),u.x),u.y);
    return res*res;
}

const mat2 mtx = mat2( 0.80,  0.60, -0.60,  0.80 );

float fbm( vec2 p )
{
    float f = 0.0;
    float time = uTime * .20;

    f += 0.500000*noise( p + time  ); p = mtx*p*2.02;
    f += 0.031250*noise( p ); p = mtx*p*2.01;
    f += 0.250000*noise( p ); p = mtx*p*2.03;
    f += 0.125000*noise( p ); p = mtx*p*2.01;
    f += 0.062500*noise( p ); p = mtx*p*2.04;
    f += 0.015625*noise( p + sin(time) );

    return f/0.96875;
}

float pattern( vec2 p )
{
    return fbm( p + fbm( p + fbm( p ) ) );
}

vec3 palette(float x) {
    vec3 black = vec3(0.015, 0.008, 0.010);   // negro intenso
    vec3 wine  = vec3(0.36, 0.04, 0.10);       // rojo vino
    vec3 wine2 = vec3(0.55, 0.10, 0.14);       // vino más claro
    vec3 gold  = vec3(0.83, 0.62, 0.20);       // dorado
    vec3 gold2 = vec3(1.00, 0.88, 0.52);       // brillo dorado

    if (x < 0.30) {
        float t = smoothstep(0.0, 1.0, x / 0.30);
        return mix(black, wine, t);
    } else if (x < 0.60) {
        float t = smoothstep(0.0, 1.0, (x - 0.30) / 0.30);
        return mix(wine, wine2, t);
    } else if (x < 0.82) {
        float t = smoothstep(0.0, 1.0, (x - 0.60) / 0.22);
        return mix(wine2, gold, t);
    } else {
        float t = smoothstep(0.0, 1.0, (x - 0.82) / 0.18);
        return mix(gold, gold2, t);
    }
}

void main() {
    vec2 uv = vUv.xy * uResolution.xy / uResolution.x;
    float shade = pattern(uv);
    vec3 color = palette(shade);
    // leve viñeta para profundidad
    float vignette = smoothstep(1.1, 0.2, distance(vUv, vec2(0.5, 0.5)));
    color *= mix(0.72, 1.0, vignette);
    gl_FragColor = vec4(color, 1.0);
}
`;

export function Tranquiluxe() {
  const ctnDom = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ctn = ctnDom.current;
    if (!ctn) return;

    const renderer = new Renderer({ alpha: false, dpr: Math.min(window.devicePixelRatio || 1, 2) });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 1);

    function resize() {
      renderer.setSize(ctn!.offsetWidth, ctn!.offsetHeight);
    }

    window.addEventListener("resize", resize, false);
    resize();

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vert,
      fragment: frag,
      uniforms: {
        uTime: { value: 0 },
        uResolution: {
          value: new Color(gl.canvas.width, gl.canvas.height, gl.canvas.width / Math.max(1, gl.canvas.height)),
        },
      },
    });

    // keep resolution uniform updated on resize
    const onResize = () => {
      resize();
      program.uniforms.uResolution.value = new Color(
        gl.canvas.width,
        gl.canvas.height,
        gl.canvas.width / Math.max(1, gl.canvas.height)
      );
    };
    window.removeEventListener("resize", resize, false);
    window.addEventListener("resize", onResize, false);

    const mesh = new Mesh(gl, { geometry, program });
    let animateId = 0;
    const update = (t: number) => {
      animateId = requestAnimationFrame(update);
      program.uniforms.uTime.value = t * 0.001;
      renderer.render({ scene: mesh });
    };
    animateId = requestAnimationFrame(update);

    const canvas = gl.canvas as HTMLCanvasElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    ctn.appendChild(canvas);

    // pause when tab hidden to save battery/perf
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(animateId);
      } else {
        cancelAnimationFrame(animateId);
        animateId = requestAnimationFrame(update);
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(animateId);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      if (canvas.parentNode === ctn) ctn.removeChild(canvas);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return <div ref={ctnDom} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

export default Tranquiluxe;
