import FlowingMenu from './FlowingMenu';

const items = [
  { link: '#overview', text: 'Overview', marquee: 'Explore the system', meta: '01', image: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&auto=format&fit=crop' },
  { link: '#motion', text: 'Motion', marquee: 'Movement and interaction', meta: '02', image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=600&auto=format&fit=crop' },
  { link: '#components', text: 'Components', marquee: 'Reusable interface elements', meta: '03', image: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?w=600&auto=format&fit=crop' },
  { link: '#about', text: 'About', marquee: 'Design with intention', meta: '04', image: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=600&auto=format&fit=crop' }
];

export default function FlowingMenuDemo() {
  return (
    <div className="flowing-menu-demo">
      <FlowingMenu
        items={items}
        speed={60}
        direction="left"
        followCursor={0.4}
        duration={0.5}
        stretch={0.6}
        magnet={0.25}
        carryContent
        showIndex
        showArrow
        intro
        ariaLabel="Demo navigation"
      />
    </div>
  );
}
