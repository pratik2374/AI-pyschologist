// Soft drifting light behind every page. Radial gradients instead of `filter: blur` +
// `mix-blend-mode`: those force the browser to re-blur and re-blend two viewport-sized
// layers on every animation frame, which pegs the GPU/CPU on modest machines. Gradients
// animate on the compositor only, and the motion stops for reduced-motion users.

const glow = (color: string) => ({ background: `radial-gradient(circle, ${color} 0%, transparent 70%)` });

export default function AmbientBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      <div
        className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full animate-ambient motion-reduce:animate-none will-change-transform"
        style={glow('#E8EAE3')}
      />
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] rounded-full animate-ambient motion-reduce:animate-none will-change-transform"
        style={{ ...glow('#EBE7DF'), animationDelay: '-5s' }}
      />
    </div>
  );
}
