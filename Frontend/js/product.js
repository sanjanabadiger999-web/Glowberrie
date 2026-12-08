import { auth } from './auth.js';
import { addToCart, refreshCartBadge, setCartBadge } from './cart-api.js';
import {
  createPlaceholder,
  createPriceBlock,
  createProductImage,
  createRatingBlock,
  createStockTag,
  createReview,
  fetchProduct,
  fetchReviews,
  fetchSimilar,
} from './catalog.js';

const detail = document.getElementById('productDetail');
const alertBox = document.getElementById('alertBox');
const reviewsBox = document.getElementById('reviewsBox');
const similarBox = document.getElementById('similarBox');
const reviewForm = document.getElementById('reviewForm');
const reviewStatus = document.getElementById('reviewStatus');

let product = null;
let quantity = 1;

function showAlert(type, message) {
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

function clearAlert() {
  alertBox.className = 'alert';
  alertBox.textContent = '';
}

// The product page itself is public: the catalog GETs need no token. Only the
// actions that write to the customer's account (cart, reviews) need a session,
// and those ask the shopper to sign in instead of redirecting away.
function hasSession() {
  return auth.hasSession();
}

function readProductId() {
  const raw = new URLSearchParams(window.location.search).get('pid');
  const pid = Number(raw);
  if (!raw || !Number.isInteger(pid) || pid <= 0) {
    return null;
  }
  return pid;
}

function createStepper() {
  const stepper = document.createElement('div');
  stepper.className = 'qty-stepper';

  const label = document.createElement('span');
  label.className = 'cart-summary-line';
  label.textContent = 'Quantity';

  const decrement = document.createElement('button');
  decrement.type = 'button';
  decrement.className = 'qty-btn';
  decrement.id = 'qtyDecrement';
  decrement.textContent = '-';
  decrement.setAttribute('aria-label', 'Decrease quantity');

  const input = document.createElement('input');
  input.className = 'qty-value';
  input.id = 'qtyInput';
  input.type = 'number';
  input.min = '1';
  input.step = '1';
  input.value = '1';
  input.setAttribute('aria-label', 'Quantity');

  const increment = document.createElement('button');
  increment.type = 'button';
  increment.className = 'qty-btn';
  increment.id = 'qtyIncrement';
  increment.textContent = '+';
  increment.setAttribute('aria-label', 'Increase quantity');

  const applyValue = (next) => {
    quantity = Math.max(1, Math.min(99, next));
    input.value = String(quantity);
    decrement.disabled = quantity <= 1;
  };

  decrement.addEventListener('click', () => applyValue(quantity - 1));
  increment.addEventListener('click', () => applyValue(quantity + 1));
  input.addEventListener('change', () => applyValue(Number(input.value) || 1));

  applyValue(1);

  const wrap = document.createElement('div');
  wrap.className = 'product-qty';
  wrap.style.display = 'flex';
  wrap.style.alignItems = 'center';
  wrap.style.gap = '10px';
  wrap.append(label, stepper);
  stepper.append(decrement, input, increment);
  return wrap;
}

function renderProduct(data) {
  product = data;
  detail.innerHTML = '';

  const media = document.createElement('div');
  media.className = 'product-detail-media';
  media.appendChild(createProductImage(data, 'product-detail-image'));
  detail.appendChild(media);

  const info = document.createElement('div');
  info.className = 'product-detail-info';

  if (data.brand) {
    const brand = document.createElement('span');
    brand.className = 'product-brand';
    brand.textContent = data.brand;
    info.appendChild(brand);
  }

  if (data.category) {
    const category = document.createElement('span');
    category.className = 'product-category';
    category.textContent = data.category;
    info.appendChild(category);
  }

  const name = document.createElement('h1');
  name.textContent = data.productName;
  info.appendChild(name);

  const rating = createRatingBlock(data);
  if (rating) info.appendChild(rating);

  const price = createPriceBlock(data);
  if (price) info.appendChild(price);

  const stock = createStockTag(data);
  if (stock) info.appendChild(stock);

  if (data.benefits) {
    const benefits = document.createElement('p');
    benefits.className = 'product-description';
    benefits.textContent = data.benefits;
    info.appendChild(benefits);
  } else if (data.description) {
    const description = document.createElement('p');
    description.className = 'product-description';
    description.textContent = data.description;
    info.appendChild(description);
  }

  info.appendChild(createStepper());

  const actions = document.createElement('div');
  actions.className = 'product-detail-actions';

  const inStock = data.available !== false;
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn';
  addBtn.id = 'addToCartBtn';
  addBtn.textContent = inStock ? 'Add to Cart' : 'Out of Stock';
  addBtn.disabled = !inStock;
  addBtn.addEventListener('click', addToCartHandler);

  const viewCart = document.createElement('a');
  viewCart.className = 'btn outline';
  viewCart.href = 'cart.html';
  viewCart.textContent = 'View Cart';

  actions.append(addBtn, viewCart);
  info.appendChild(actions);

  detail.appendChild(info);

  // Only the fields the catalog actually provides are shown. The catalog holds
  // name/category/image today, so price/brand/rating blocks stay hidden rather
  // than showing invented values.
  if (data.price == null && data.discountPrice == null && !data.brand && !data.description && !data.benefits) {
    const note = document.createElement('p');
    note.className = 'muted-note';
    note.textContent = 'Showing the details available in the product catalog.';
    info.appendChild(note);
  }
}

function renderLoadError(message) {
  detail.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'empty-cart';
  box.style.gridColumn = '1 / -1';

  const title = document.createElement('h2');
  title.textContent = 'Product not available';

  const text = document.createElement('p');
  text.textContent = message;

  const back = document.createElement('a');
  back.className = 'btn';
  back.href = 'home.html';
  back.textContent = 'Back to shop';

  box.append(title, text, back);
  detail.appendChild(box);
}

// ---- reviews -------------------------------------------------------------

function renderReviews(reviews) {
  reviewsBox.innerHTML = '';

  const heading = document.createElement('h2');
  heading.className = 'section-title';
  heading.textContent = 'Reviews (' + reviews.length + ')';
  reviewsBox.appendChild(heading);

  if (!reviews.length) {
    const empty = document.createElement('p');
    empty.className = 'muted-note';
    empty.textContent = 'No reviews yet. Be the first to share your experience.';
    reviewsBox.appendChild(empty);
    return;
  }

  const list = document.createElement('div');
  list.className = 'review-list';

  for (const review of reviews) {
    const item = document.createElement('article');
    item.className = 'review-item';

    const stars = document.createElement('span');
    stars.className = 'review-stars';
    stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    stars.setAttribute('aria-label', review.rating + ' out of 5 stars');

    const author = document.createElement('span');
    author.className = 'review-author';
    author.textContent = review.username;

    const text = document.createElement('p');
    text.className = 'review-text';
    text.textContent = review.reviewText;

    item.append(stars, author, text);
    list.appendChild(item);
  }

  reviewsBox.appendChild(list);
}

function initReviewForm(pid) {
  if (!reviewForm) return;

  // The star radio group is name="rating" (ids star1..star5) - read the checked
  // radio directly instead of relying on a wrapper id.
  const ratingInputs = Array.from(reviewForm.querySelectorAll('input[name="rating"]'));
  const textInput = reviewForm.querySelector('#reviewText');
  const submitBtn = reviewForm.querySelector('#reviewSubmitBtn');

  // Star radio group: default to 5 so the form is never submitted empty.
  for (const input of ratingInputs) {
    if (input.value === '5') input.checked = true;
  }

  const selectedRating = () => {
    const checked = ratingInputs.find((input) => input.checked);
    if (checked) return Number(checked.value);
    const fallback = ratingInputs.find((input) => input.value === '5') || ratingInputs[0];
    return fallback ? Number(fallback.value) : 5;
  };

  reviewForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    reviewStatus.textContent = '';
    reviewStatus.className = 'review-status';

    if (!hasSession()) {
      reviewStatus.textContent = 'Sign in to write a review.';
      reviewStatus.className = 'review-status error';
      return;
    }

    const rating = selectedRating();
    const reviewText = textInput.value.trim();

    if (!reviewText) {
      reviewStatus.textContent = 'Please write your review before submitting.';
      reviewStatus.className = 'review-status error';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
      await createReview(pid, { rating, reviewText });
      textInput.value = '';
      reviewStatus.textContent = 'Thanks! Your review has been published.';
      reviewStatus.className = 'review-status success';
      await loadReviews(pid);
    } catch (err) {
      reviewStatus.textContent = err.message;
      reviewStatus.className = 'review-status error';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit review';
    }
  });
}

async function loadReviews(pid) {
  try {
    renderReviews(await fetchReviews(pid));
  } catch (err) {
    reviewsBox.innerHTML = '';
    const note = document.createElement('p');
    note.className = 'muted-note';
    note.textContent = 'Could not load reviews: ' + err.message;
    reviewsBox.appendChild(note);
  }
}

// ---- similar products ----------------------------------------------------

function createMiniCard(item) {
  const card = document.createElement('a');
  card.className = 'product-card mini';
  card.href = 'product.html?pid=' + item.pid;

  const media = document.createElement('div');
  media.className = 'product-media';
  media.appendChild(createProductImage(item, 'product-image'));
  card.appendChild(media);

  const body = document.createElement('div');
  body.className = 'product-body';

  const name = document.createElement('h3');
  name.className = 'product-name';
  name.textContent = item.productName;
  body.appendChild(name);

  const price = createPriceBlock(item);
  if (price) body.appendChild(price);

  card.appendChild(body);
  return card;
}

async function loadSimilar(pid) {
  try {
    const items = await fetchSimilar(pid, 4);
    similarBox.innerHTML = '';
    if (!items.length) return;

    const heading = document.createElement('h2');
    heading.className = 'section-title';
    heading.textContent = 'Similar products';
    similarBox.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'product-grid';
    for (const item of items) {
      grid.appendChild(createMiniCard(item));
    }
    similarBox.appendChild(grid);
  } catch (_) {
    // Similar products are a nice-to-have; a failure must not break the page.
    similarBox.innerHTML = '';
  }
}

async function loadProduct() {
  const pid = readProductId();
  if (pid === null) {
    renderLoadError('No product was selected. Choose a product from the shop.');
    return;
  }

  try {
    renderProduct(await fetchProduct(pid));
  } catch (err) {
    console.error(err);
    renderLoadError(
      err.message.includes('404')
        ? 'That product does not exist in the catalog.'
        : 'Cannot reach GlowBerrie BE. Is it running on :8080?'
    );
    return;
  }

  initReviewForm(pid);
  loadReviews(pid);
  loadSimilar(pid);
}

async function addToCartHandler() {
  if (!product) return;

  if (!hasSession()) {
    showAlert('info', 'Sign in to add products to your cart.');
    return;
  }

  const addBtn = document.getElementById('addToCartBtn');
  addBtn.disabled = true;
  const originalLabel = addBtn.textContent;
  addBtn.textContent = 'Adding...';
  clearAlert();

  try {
    // Only productId + quantity are sent; the backend snapshots the product.
    const cart = await addToCart(product.pid, quantity);
    setCartBadge(cart.itemCount);
    showAlert('success', 'Added ' + quantity + ' x ' + product.productName + ' to your cart.');
  } catch (err) {
    showAlert('error', err.message);
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = originalLabel;
  }
}

loadProduct();
if (hasSession()) refreshCartBadge();
