const pointerLight = document.getElementById('pointerLight');

document.addEventListener('pointermove', (e) => {
    pointerLight.style.opacity = '1';
    pointerLight.style.left = `${e.clientX}px`;
    pointerLight.style.top = `${e.clientY}px`;
});
document.addEventListener('pointerleave', () => pointerLight.style.opacity = '0');

// Wishlist toggle
document.querySelectorAll('.wishlist-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const svg = btn.querySelector('.heart-icon');
        const isFilled = svg.classList.toggle('filled');
        if (isFilled) {
            svg.style.fill = '#ef4444';
            svg.style.stroke = 'none';
        } else {
            svg.style.fill = 'none';
            svg.style.stroke = 'currentColor';
        }
        btn.style.transform = 'scale(0.85)';
        setTimeout(() => btn.style.transform = 'scale(1)', 150);
    });
});

// Add to cart feedback
function handleAddToCart(button) {
    if (button.classList.contains('added')) return;
    
    const span = button.querySelector('span');
    const svg = button.querySelector('.cart-svg');
    
    button.classList.add('added');
    span.textContent = 'Added';
    svg.innerHTML = '<path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/>';
    
    setTimeout(() => {
        button.classList.remove('added');
        span.textContent = 'Add to Cart';
        svg.innerHTML = '<path d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" stroke-linecap="round" stroke-linejoin="round"/>';
    }, 2000);
}
