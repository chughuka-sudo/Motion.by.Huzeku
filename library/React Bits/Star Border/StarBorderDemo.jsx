import StarBorder from './StarBorder';
import './star-border-demo.css';

export default function StarBorderDemo() {
  return (
    <main className="star-border-demo">
      <StarBorder
        color="#ffffff"
        trailColor="#ffffff"
        duration={4}
        direction="clockwise"
        stars={1}
        trailLength={0.3}
        thickness={1}
        radius={12}
        glow={0.6}
        hover="lap"
        sparkle={false}
        clickPulse
        theme="dark"
      >
        Get started
      </StarBorder>
    </main>
  );
}
