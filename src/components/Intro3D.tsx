import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const IMPACT = 1.4;
const END = 3.0;

interface Props { onDone: () => void }

function Ball({ clock }: { clock: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.current;
    if (!ref.current) return;
    const p = THREE.MathUtils.clamp((t - 0.5) / 0.9, 0, 1);
    const eased = 1 - Math.pow(1 - p, 2);
    ref.current.position.set(Math.sin(p * Math.PI) * 0.35, 0.55 - eased * 0.18, THREE.MathUtils.lerp(-7, 1.2, eased));
    ref.current.rotation.y += 0.22;
    ref.current.rotation.x += 0.12;
    ref.current.visible = t >= 0.5 && t < IMPACT + 0.2;
    if (trail.current) trail.current.visible = t >= 0.8 && t <= IMPACT + 0.15;
  });
  return (
    <group>
      <group ref={trail}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[0, 0.5 - i * 0.01, -1.2 - i * 0.8]}>
            <sphereGeometry args={[0.035 + i * 0.004, 8, 8]} />
            <meshBasicMaterial color="#C6FF3D" transparent opacity={0.5 - i * 0.05} />
          </mesh>
        ))}
      </group>
      <group ref={ref}>
        <mesh castShadow><sphereGeometry args={[0.28, 24, 24]} /><meshStandardMaterial color="#B3121B" roughness={0.28} metalness={0.18} emissive="#5a0000" emissiveIntensity={0.2} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.278, 0.008, 6, 32]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.278, 0.006, 6, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.8} /></mesh>
      </group>
    </group>
  );
}

function Stumps({ clock }: { clock: React.MutableRefObject<number> }) {
  const stumps = useRef<(THREE.Mesh | null)[]>([]);
  const bails = useRef<(THREE.Mesh | null)[]>([]);
  const ring = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const impactT = useRef(-1);
  useFrame(() => {
    const t = clock.current;
    if (t >= IMPACT && impactT.current < 0) impactT.current = t;
    const since = impactT.current < 0 ? -1 : t - impactT.current;
    stumps.current.forEach((m, i) => {
      if (!m) return;
      if (since >= 0) {
        const dir = i === 1 ? 0 : i === 0 ? -1 : 1;
        m.position.x = (i - 1) * 0.22 + dir * since * 0.9;
        m.rotation.z = dir * since * 1.6;
        m.position.y = 0.28 - Math.max(0, since - 0.3) * 0.5;
      }
    });
    bails.current.forEach((m, i) => {
      if (!m) return;
      if (since >= 0) {
        m.position.set((i === 0 ? -0.12 : 0.12) + (i === 0 ? -1 : 1) * since * 1.4, 0.62 + since * 1.4 - since * since * 2.2, 0.1 + since * 0.5);
        m.rotation.x += 0.25; m.rotation.z += 0.18;
      }
    });
    if (ring.current) {
      ring.current.visible = since >= 0 && since < 0.7;
      const s = 1 + Math.max(0, since) * 9;
      ring.current.scale.setScalar(s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 - since);
    }
    if (sparks.current) {
      sparks.current.visible = since >= 0 && since < 0.6;
      sparks.current.children.forEach((c, i) => {
        const a = (i / sparks.current!.children.length) * Math.PI * 2;
        c.position.set(Math.cos(a) * since * 2.2, 0.6 + Math.sin(a) * since * 1.6, since * 0.6);
      });
    }
  });
  return (
    <group position={[0, 0, 1.5]}>
      {[0, 1, 2].map((i) => <mesh key={i} ref={(el) => { stumps.current[i] = el; }} position={[(i - 1) * 0.22, 0.28, 0]}>
        <cylinderGeometry args={[0.045, 0.05, 0.56, 10]} /><meshStandardMaterial color="#e8e2d2" roughness={0.5} />
      </mesh>)}
      {[0, 1].map((i) => <mesh key={i} ref={(el) => { bails.current[i] = el; }} position={[i === 0 ? -0.12 : 0.12, 0.62, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.24, 8]} /><meshStandardMaterial color="#e8e2d2" />
      </mesh>)}
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.2, 0.24, 48]} /><meshBasicMaterial color="#C6FF3D" transparent opacity={0} side={THREE.DoubleSide} /></mesh>
      <group ref={sparks} visible={false}>{Array.from({ length: 10 }).map((_, i) => <mesh key={i}><sphereGeometry args={[0.03, 6, 6]} /><meshBasicMaterial color={i % 2 ? "#C6FF3D" : "#FF3B3B"} /></mesh>)}</group>
    </group>
  );
}

function Stage({ clock, onDone, onImpact, mobile }: { clock: React.MutableRefObject<number>; onDone: () => void; onImpact: () => void; mobile: boolean }) {
  const { camera } = useThree();
  const impacted = useRef(false);
  const done = useRef(false);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.current;
    const speed = t > IMPACT && t < IMPACT + 0.35 ? 0.4 : 1;
    clock.current += dt * speed;
    if (!impacted.current && clock.current >= IMPACT) { impacted.current = true; onImpact(); }
    if (!done.current && clock.current >= END) { done.current = true; onDone(); }
    const push = THREE.MathUtils.clamp(clock.current / 1.4, 0, 1);
    const pull = THREE.MathUtils.clamp((clock.current - 2.7) / 0.3, 0, 1);
    camera.position.z = 6 - push * 1.4 + pull * 1.4;
    if (clock.current > IMPACT && clock.current < IMPACT + 0.15) {
      camera.position.x = (Math.random() - 0.5) * 0.12;
      camera.position.y = (Math.random() - 0.5) * 0.08;
    } else { camera.position.x = 0; camera.position.y = 0; }
    camera.lookAt(0, 0.3, 0);
  });
  return (
    <>
      <color attach="background" args={["#0B1220"]} />
      <fog attach="fog" args={["#0B1220", 6, 22]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} />
      <spotLight position={[-5, 7, 2]} angle={0.45} penumbra={0.8} intensity={55} color="#dbeafe" distance={20} />
      <spotLight position={[5, 7, 2]} angle={0.45} penumbra={0.8} intensity={55} color="#dbeafe" distance={20} />
      <pointLight position={[0, 1, 3]} intensity={4} color="#C6FF3D" distance={8} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -2]}>
        <planeGeometry args={[12, 24]} /><meshStandardMaterial color="#123322" roughness={0.9} />
      </mesh>
      {[-1, 1].map((x) => <mesh key={x} position={[x * 1.1, 0, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.025, 20]} /><meshBasicMaterial color="#e5e7eb" transparent opacity={0.5} />
      </mesh>)}
      {!mobile && Array.from({ length: 14 }).map((_, i) => <mesh key={i} position={[(i % 2 ? 1 : -1) * (2.4 + (i % 3) * 0.7), 1 + (i % 5) * 0.5, -1 - i * 0.7]}>
        <sphereGeometry args={[0.012, 5, 5]} /><meshBasicMaterial color="#fff" transparent opacity={0.35} />
      </mesh>)}
      <Ball clock={clock} />
      <Stumps clock={clock} />
    </>
  );
}

function playThud(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.23);
  } catch { /* audio unavailable */ }
}

export default function Intro3D({ onDone }: Props) {
  const [phase, setPhase] = useState(0);
  const [sound, setSound] = useState(false);
  const clock = useRef(0);
  const mobile = useMemo(() => window.innerWidth < 820, []);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const lowData = localStorage.getItem("runova.lowdata.v1") === "on";

  useEffect(() => {
    if (reduced || lowData) { const t = window.setTimeout(onDone, 600); return () => window.clearTimeout(t); }
    const t = window.setTimeout(() => setPhase(2), 1900);
    return () => window.clearTimeout(t);
  }, [onDone, reduced, lowData]);

  if (reduced || lowData) return <div className="intro-fade"><div className="intro-wordmark italic">RUNOVA</div></div>;

  return (
    <div className="intro-layer" role="presentation" aria-hidden="true">
      <div className="intro-canvas" aria-hidden="true">
        <Canvas
          dpr={Math.min(window.devicePixelRatio, 2)}
          gl={{ antialias: !mobile, powerPreference: "high-performance" }}
          camera={{ position: [0, 1.4, 6], fov: 48 }}
        >
          <Stage clock={clock} mobile={mobile} onImpact={() => { setPhase(1); playThud(sound); }} onDone={onDone} />
        </Canvas>
      </div>
      <div className={`intro-logo ${phase >= 2 ? "show" : ""}`}>
        <div className="intro-wordmark italic">RUNOVA</div>
        <div className="intro-tagline">EVERY BALL COUNTS.</div>
      </div>
      <button className="intro-sound" onClick={(e) => { e.stopPropagation(); setSound((s) => !s); }}>{sound ? "🔊" : "🔇"}</button>
      <span className="sr-only">RUNOVA loading</span>
    </div>
  );
}
