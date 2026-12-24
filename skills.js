// Skills page: adds up the total level and fills in the details box.
// The skills themselves are in skills.html (look for EDIT ME).
const MAX_LEVEL = 99;

const tiles = document.querySelectorAll('button.tile');
const total = document.getElementById('total');
const details = document.getElementById('details');
const text = document.getElementById('details-text');
const bar = document.getElementById('details-bar');
const left = document.getElementById('details-left');

// Total level
let sum = 0;
document.querySelectorAll('#skills .level b').forEach(function (number) {
    sum += Number(number.textContent);
});
total.querySelector('b').textContent = sum;
total.hidden = false;
details.hidden = false;

function showDetails(tile) {
    tiles.forEach(function (other) {
        other.classList.toggle('picked', other === tile);
        other.removeAttribute('aria-describedby');
    });
    tile.setAttribute('aria-describedby', 'details'); // screen readers read the box too

    const name = tile.querySelector('.name').textContent;
    const level = Number(tile.querySelector('.level b').textContent);
    const note = tile.dataset.note; // optional, e.g. "Learning"

    text.textContent = name + ' level: ' + level + ' / ' + MAX_LEVEL + (note ? ' (' + note + ')' : '');
    bar.hidden = false;
    bar.firstElementChild.style.width = (level / MAX_LEVEL * 100) + '%';
    left.textContent = 'Levels to go: ' + (MAX_LEVEL - level);
}

tiles.forEach(function (tile) {
    tile.addEventListener('mouseenter', function () { showDetails(tile); });
    tile.addEventListener('focus', function () { showDetails(tile); });
    tile.addEventListener('click', function () { showDetails(tile); }); // taps on a phone
});
