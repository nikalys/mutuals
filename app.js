/**
 * app.js — Mutual Checker
 */

// ── Parser (inlined — handles both Instagram export URL formats) ──────────────
// followers : https://www.instagram.com/username
// following : https://www.instagram.com/_u/username
function parseUsernamesFromHTML(html) {
  var pattern = /href="https:\/\/www\.instagram\.com\/(?:_u\/)?([^"/?&]+)"/g;
  var usernames = new Set();
  var match;
  while ((match = pattern.exec(html)) !== null) {
    usernames.add(match[1]);
  }
  return Array.from(usernames).sort();
}

function parseUsernamesFromFile(file) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onload = function (e) { resolve(parseUsernamesFromHTML(e.target.result)); };
    reader.onerror = function () { reject(new Error('Failed to read file: ' + file.name)); };
    reader.readAsText(file, 'UTF-8');
  });
}

// ── State ────────────────────────────────────────────────────────────────────
var followersData = null;
var followingData = null;

// ── Element refs ─────────────────────────────────────────────────────────────
var viewResults = document.getElementById('view-results');

var inputFollowers = document.getElementById('input-followers');
var inputFollowing = document.getElementById('input-following');

var cellFollowers = document.getElementById('cell-followers');
var cellFollowing = document.getElementById('cell-following');

var circleFollowers = document.getElementById('circle-followers');
var circleFollowing = document.getElementById('circle-following');

var filenameFollowers = document.getElementById('filename-followers');
var filenameFollowing = document.getElementById('filename-following');

var countFollowers = document.getElementById('count-followers');
var countFollowing = document.getElementById('count-following');

var statusDot = document.getElementById('status-dot');
var statusText = document.getElementById('status-text');
var statusSub = document.getElementById('status-sub');
var statusBadge = document.getElementById('status-badge');

var btnCompare = document.getElementById('btn-compare');

var cellError = document.getElementById('cell-error');
var errorText = document.getElementById('error-text');

var countNFB = document.getElementById('count-not-following-back');
var countMut = document.getElementById('count-mutuals');
var countFans = document.getElementById('count-fans');

var listNFB = document.getElementById('list-not-following-back');
var listMut = document.getElementById('list-mutuals');
var listFans = document.getElementById('list-fans');

// ── File input handlers ───────────────────────────────────────────────────────
inputFollowers.addEventListener('change', function () { handleFile(inputFollowers, 'followers'); });
inputFollowing.addEventListener('change', function () { handleFile(inputFollowing, 'following'); });

function handleFile(input, type) {
  var file = input.files[0];
  if (!file) return;

  var isFollowers = type === 'followers';
  var cell = isFollowers ? cellFollowers : cellFollowing;
  var circle = isFollowers ? circleFollowers : circleFollowing;
  var fnEl = isFollowers ? filenameFollowers : filenameFollowing;
  var countEl = isFollowers ? countFollowers : countFollowing;

  // Validate: must be .html
  if (!file.name.toLowerCase().endsWith('.html')) {
    cell.classList.remove('loaded');
    cell.classList.add('error');
    circle.textContent = '!';
    cellError.style.display = 'flex';
    errorText.textContent = 'Wrong file type — please upload an .html file (got: ' + file.name + ')';
    if (isFollowers) followersData = null;
    else followingData = null;
    updateStatus();
    return;
  }

  // Reset
  cellError.style.display = 'none';
  cell.classList.remove('loaded', 'error');

  parseUsernamesFromFile(file).then(function (usernames) {
    if (usernames.length === 0) throw new Error('No usernames found — check file format.');

    if (isFollowers) followersData = usernames;
    else followingData = usernames;

    cell.classList.add('loaded');
    circle.textContent = '✓';
    fnEl.textContent = file.name;
    fnEl.hidden = false;
    countEl.textContent = usernames.length + ' names found';
    countEl.hidden = false;
    updateStatus();

  }).catch(function (err) {
    cell.classList.add('error');
    circle.textContent = '!';
    cellError.style.display = 'flex';
    errorText.textContent = err.message || 'Format error detected';
    if (isFollowers) followersData = null;
    else followingData = null;
    updateStatus();
  });
}

// ── Status bar ────────────────────────────────────────────────────────────────
function updateStatus() {
  var hasBoth = followersData && followingData;
  var hasNone = !followersData && !followingData;

  if (hasBoth) {
    statusDot.className = 'status-dot ready';
    statusDot.textContent = '✓';
    statusText.textContent = 'Status: Ready';
    statusSub.textContent = 'Both files loaded — click Compare to continue';
    statusBadge.className = 'badge ready';
    statusBadge.textContent = 'Ready';
    btnCompare.disabled = false;
  } else if (hasNone) {
    statusDot.className = 'status-dot';
    statusDot.textContent = '···';
    statusText.textContent = 'Status: Incomplete';
    statusSub.textContent = 'Upload both files to continue';
    statusBadge.className = 'badge';
    statusBadge.textContent = 'Pending';
    btnCompare.disabled = true;
  } else {
    statusDot.className = 'status-dot';
    statusDot.textContent = '···';
    statusText.textContent = 'Status: Incomplete';
    statusSub.textContent = followersData ? 'Missing following data' : 'Missing followers data';
    statusBadge.className = 'badge';
    statusBadge.textContent = 'Pending';
    btnCompare.disabled = true;
  }
}

// ── Compare ───────────────────────────────────────────────────────────────────
btnCompare.addEventListener('click', function () {
  if (!followersData || !followingData) return;

  var followerSet = new Set(followersData);
  var followingSet = new Set(followingData);

  var notFollowingBack = followingData.filter(function (u) { return !followerSet.has(u); });
  var fans = followersData.filter(function (u) { return !followingSet.has(u); });
  var mutuals = followingData.filter(function (u) { return followerSet.has(u); });

  countNFB.textContent = notFollowingBack.length;
  countMut.textContent = mutuals.length;
  countFans.textContent = fans.length;

  renderList(listNFB, notFollowingBack);
  renderList(listMut, mutuals);
  renderList(listFans, fans);

  // Reveal results below upload on the same page
  viewResults.classList.add('active');
  viewResults.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ── Render username list (plain text, no avatars) ─────────────────────────────
function renderList(ul, usernames) {
  ul.innerHTML = '';
  if (usernames.length === 0) {
    var empty = document.createElement('li');
    empty.innerHTML = '<span class="username-text" style="color:var(--text-secondary)">— none —</span>';
    ul.appendChild(empty);
    return;
  }
  for (var i = 0; i < usernames.length; i++) {
    var li = document.createElement('li');
    li.innerHTML = '<span class="username-text">' + usernames[i] + '</span>';
    ul.appendChild(li);
  }
}
