(function () {
  const CART_KEY = "gela-cart-v1";
  const INSTALLMENT_MINIMUM = 50000;
  const PROMO_CODE = "GELA10";
  const PROMO_DISCOUNT = 0.1;
  const currency = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
  let state = readState();

  function readState() {
    try {
      const savedState = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      const savedItems = savedState && Array.isArray(savedState.items) ? savedState.items : [];
      return {
        items: savedItems.filter(function (item) {
          return item &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            typeof item.image === "string" &&
            typeof item.productUrl === "string" &&
            Number.isFinite(item.price) &&
            item.price > 0 &&
            Number.isFinite(item.quantity) &&
            item.quantity > 0 &&
            Number.isFinite(item.stock) &&
            item.stock > 0;
        }),
        coupon: savedState && savedState.coupon === PROMO_CODE ? PROMO_CODE : ""
      };
    } catch (error) {
      console.error("No se pudo leer el carrito guardado.", error);
      return { items: [], coupon: "" };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error("No se pudo guardar el carrito.", error);
      showCartFeedback("No se pudieron guardar los cambios en este navegador.");
      return false;
    }
  }

  function formatPrice(amount) {
    return currency.format(amount);
  }

  function getCardProduct(card) {
    const title = card.querySelector(".card__title");
    const image = card.querySelector(".card__img");
    const price = card.querySelector(".card__price");
    const variant = card.querySelector(".card__material");
    if (!title || !image || !price) {
      return null;
    }

    const imageName = image.getAttribute("src").split("/").pop().split(".")[0];
    const id = (title.textContent + "-" + imageName)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const stockValue = Number.parseInt(card.dataset.stock, 10);
    const parsedPrice = Number.parseInt(price.textContent.replace(/[^\d]/g, ""), 10);

    return {
      id: id,
      title: title.textContent.trim(),
      variant: variant ? variant.textContent.trim() : "",
      image: image.src,
      price: parsedPrice,
      stock: Number.isFinite(stockValue) && stockValue > 0 ? stockValue : 12,
      productUrl: window.location.href.split("#")[0] + "#" + id
    };
  }

  function updateBadges() {
    const quantity = state.items.reduce(function (total, item) {
      return total + item.quantity;
    }, 0);
    document.querySelectorAll(".cart-badge").forEach(function (badge) {
      badge.textContent = String(quantity);
      badge.setAttribute("aria-label", quantity + " productos en el carrito");
    });
  }

  function showCartFeedback(message) {
    const feedback = document.getElementById("cart-feedback");
    if (feedback) {
      feedback.textContent = message;
      return;
    }
    let toast = document.querySelector(".cart-toast");
    if (!toast) {
      toast = createElement("div", "cart-toast");
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toast.hideTimer);
    toast.hideTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2600);
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  function renderCart() {
    const list = document.getElementById("cart-items-list");
    if (!list) {
      updateBadges();
      return;
    }

    list.replaceChildren();
    const empty = document.getElementById("cart-empty");
    const hasItems = state.items.length > 0;
    empty.hidden = hasItems;
    list.hidden = !hasItems;
    document.getElementById("checkout-link").hidden = !hasItems;

    let subtotal = 0;
    let totalQuantity = 0;
    state.items.forEach(function (item) {
      subtotal += item.price * item.quantity;
      totalQuantity += item.quantity;
      list.appendChild(createCartItem(item));
    });

    const discount = state.coupon === PROMO_CODE ? Math.round(subtotal * PROMO_DISCOUNT) : 0;
    const total = subtotal - discount;
    document.getElementById("cart-item-count").textContent = "(" + totalQuantity + ")";
    document.getElementById("cart-subtotal").textContent = formatPrice(subtotal);
    document.getElementById("cart-discount").textContent = "−" + formatPrice(discount);
    document.getElementById("cart-discount-row").hidden = discount === 0;
    document.getElementById("cart-total").textContent = formatPrice(total);

    const promoInput = document.getElementById("promo-code");
    const promoFeedback = document.getElementById("promo-feedback");
    if (state.coupon) {
      promoInput.value = state.coupon;
      promoFeedback.textContent = "Código GELA10 aplicado: 10% de descuento.";
      promoFeedback.classList.add("is-success");
    } else {
      promoFeedback.textContent = "";
      promoFeedback.classList.remove("is-success");
    }
    document.getElementById("remove-promo").hidden = !state.coupon;

    renderInstallmentProgress(total);
    updateBadges();
  }

  function createCartItem(item) {
    const article = createElement("article", "cart-item");
    article.dataset.productId = item.id;

    const productLink = createElement("a", "cart-item__image-link");
    productLink.href = item.productUrl;
    productLink.setAttribute("aria-label", "Volver al producto " + item.title);
    const image = createElement("img", "cart-item__image");
    image.src = item.image;
    image.alt = item.title;
    productLink.appendChild(image);

    const details = createElement("div", "cart-item__details");
    const title = createElement("a", "cart-item__title", item.title);
    title.href = item.productUrl;
    details.appendChild(title);
    if (item.variant) {
      details.appendChild(createElement("p", "cart-item__variant", item.variant));
    }
    if (item.stock <= 3) {
      details.appendChild(createElement("p", "cart-item__stock", "Últimas " + item.stock + " unidades"));
    }
    details.appendChild(createElement("p", "cart-item__unit-price", "Precio unitario: " + formatPrice(item.price)));

    const controls = createElement("div", "cart-item__controls");
    const quantity = createElement("div", "quantity-control");
    quantity.setAttribute("aria-label", "Cantidad de " + item.title);
    quantity.appendChild(createQuantityButton("decrease", "−", "Quitar una unidad"));
    const quantityValue = createElement("span", "quantity-control__value", String(item.quantity));
    quantityValue.setAttribute("aria-live", "polite");
    quantity.appendChild(quantityValue);
    quantity.appendChild(createQuantityButton("increase", "+", "Agregar una unidad"));
    controls.appendChild(quantity);

    const removeButton = createElement("button", "cart-item__remove", "Quitar");
    removeButton.type = "button";
    removeButton.dataset.cartAction = "remove";
    controls.appendChild(removeButton);

    const subtotal = createElement("strong", "cart-item__subtotal", formatPrice(item.price * item.quantity));
    subtotal.setAttribute("aria-label", "Subtotal del producto");

    article.append(productLink, details, controls, subtotal);
    return article;
  }

  function createQuantityButton(action, label, accessibleName) {
    const button = createElement("button", "quantity-control__button", label);
    button.type = "button";
    button.dataset.cartAction = action;
    button.setAttribute("aria-label", accessibleName);
    return button;
  }

  function renderInstallmentProgress(total) {
    const message = document.getElementById("installment-message");
    if (!message) {
      return;
    }
    const progress = document.querySelector(".installment-progress__track");
    const bar = document.querySelector(".installment-progress__bar");
    const progressValue = Math.min(total, INSTALLMENT_MINIMUM);
    const percent = (progressValue / INSTALLMENT_MINIMUM) * 100;
    progress.setAttribute("aria-valuenow", String(progressValue));
    bar.style.width = percent + "%";

    if (total >= INSTALLMENT_MINIMUM) {
      message.textContent = "¡Ya tenés 3 cuotas sin interés!";
      progress.classList.add("is-complete");
    } else {
      message.textContent = "Te falta " + formatPrice(INSTALLMENT_MINIMUM - total) + " para tener 3 cuotas sin interés.";
      progress.classList.remove("is-complete");
    }
  }

  function addProduct(product) {
    if (!Number.isFinite(product.price) || product.price <= 0) {
      showCartFeedback("No se pudo agregar el producto porque su precio no es válido.");
      return;
    }

    const currentItem = state.items.find(function (item) {
      return item.id === product.id;
    });
    if (currentItem) {
      if (currentItem.quantity >= currentItem.stock) {
        showCartFeedback("No hay más unidades disponibles de " + currentItem.title + ".");
        return;
      }
      currentItem.quantity += 1;
    } else {
      state.items.push(Object.assign({}, product, { quantity: 1 }));
    }

    const saved = saveState();
    renderCart();
    if (saved) {
      showCartFeedback(product.title + " se agregó al carrito.");
    }
  }

  document.querySelectorAll(".card").forEach(function (card, index) {
    const product = getCardProduct(card);
    if (!product) {
      return;
    }
    card.id = product.id + (document.getElementById(product.id) ? "-" + index : "");
    product.productUrl = window.location.href.split("#")[0] + "#" + card.id;
    const button = card.querySelector(".card__btn");
    if (button) {
      button.addEventListener("click", function () {
        addProduct(product);
      });
    }
  });

  const cartList = document.getElementById("cart-items-list");
  if (cartList) {
    cartList.addEventListener("click", function (event) {
      const button = event.target.closest("[data-cart-action]");
      if (!button) {
        return;
      }
      const article = button.closest(".cart-item");
      const item = state.items.find(function (cartItem) {
        return cartItem.id === article.dataset.productId;
      });
      if (!item) {
        return;
      }

      const action = button.dataset.cartAction;
      if (action === "increase") {
        if (item.quantity >= item.stock) {
          showCartFeedback("No hay más unidades disponibles de " + item.title + ".");
          return;
        }
        item.quantity += 1;
      } else if (action === "decrease") {
        if (item.quantity > 1) {
          item.quantity -= 1;
        }
      } else if (action === "remove") {
        state.items = state.items.filter(function (cartItem) {
          return cartItem.id !== item.id;
        });
      }

      const saved = saveState();
      renderCart();
      if (saved) {
        showCartFeedback(action === "remove" ? item.title + " se quitó del carrito." : item.title + " se actualizó.");
      }
    });
  }

  const promoForm = document.getElementById("promo-form");
  if (promoForm) {
    promoForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const input = document.getElementById("promo-code");
      const feedback = document.getElementById("promo-feedback");
      const code = input.value.trim().toUpperCase();
      if (code !== PROMO_CODE) {
        feedback.textContent = "Ese código no es válido. Revisá que esté escrito correctamente.";
        feedback.classList.remove("is-success");
        return;
      }
      state.coupon = PROMO_CODE;
      saveState();
      renderCart();
    });
  }

  const removePromoButton = document.getElementById("remove-promo");
  if (removePromoButton) {
    removePromoButton.addEventListener("click", function () {
      state.coupon = "";
      saveState();
      renderCart();
    });
  }

  window.addEventListener("storage", function (event) {
    if (event.key === CART_KEY) {
      state = readState();
      renderCart();
    }
  });

  renderCart();
})();
