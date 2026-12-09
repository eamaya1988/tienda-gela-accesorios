(function () {
  const CART_KEY = "gela-cart-v1";
  const ORDER_KEY = "gela-last-order-v1";
  const INSTALLMENT_MINIMUM = 50000;
  const SHIPPING_OPTIONS = {
    correo: { label: "Correo Argentino", cost: 3500, addressRequired: true },
    andreani: { label: "Andreani", cost: 4500, addressRequired: true },
    pickup: { label: "Retiro por el local", cost: 0, addressRequired: false }
  };
  const currency = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });
  const installmentCurrency = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const form = document.getElementById("checkout-form");
  const feedback = document.getElementById("checkout-feedback");
  let cartState;

  function readCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      const items = saved && Array.isArray(saved.items) ? saved.items : [];
      return {
        items: items.filter(function (item) {
          return item &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            typeof item.image === "string" &&
            Number.isFinite(item.price) &&
            item.price > 0 &&
            Number.isFinite(item.quantity) &&
            item.quantity > 0;
        }),
        coupon: saved && saved.coupon === "GELA10" ? "GELA10" : ""
      };
    } catch (error) {
      console.error("No se pudo leer el carrito para finalizar la compra.", error);
      return null;
    }
  }

  function formatPrice(amount) {
    return currency.format(amount);
  }

  function setFeedback(message) {
    feedback.textContent = message;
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

  function getTotals() {
    const subtotal = cartState.items.reduce(function (sum, item) {
      return sum + item.price * item.quantity;
    }, 0);
    const discount = cartState.coupon === "GELA10" ? Math.round(subtotal * 0.1) : 0;
    return { subtotal: subtotal, discount: discount, merchandiseTotal: subtotal - discount };
  }

  function renderItems() {
    const list = document.getElementById("checkout-items");
    list.replaceChildren();
    cartState.items.forEach(function (item) {
      const row = createElement("div", "checkout-line-item");
      const product = createElement("div", "checkout-line-item__product");
      product.appendChild(createElement("strong", "", item.title));
      if (item.variant) {
        product.appendChild(createElement("small", "", item.variant));
      }
      product.appendChild(createElement("small", "", "Cantidad: " + item.quantity));
      row.append(product, createElement("strong", "", formatPrice(item.price * item.quantity)));
      list.appendChild(row);
    });
  }

  function updateCheckout() {
    const totals = getTotals();
    const shippingKey = form.elements.shipping.value;
    const shipping = SHIPPING_OPTIONS[shippingKey];
    const total = totals.merchandiseTotal + shipping.cost;
    const eligibleForInstallments = totals.merchandiseTotal >= INSTALLMENT_MINIMUM;
    const address = document.getElementById("checkout-address");
    const pickupNote = document.getElementById("checkout-pickup-note");
    address.hidden = !shipping.addressRequired;
    pickupNote.hidden = shipping.addressRequired;
    address.querySelectorAll("input").forEach(function (input) {
      input.required = shipping.addressRequired;
    });

    document.getElementById("checkout-subtotal").textContent = formatPrice(totals.subtotal);
    document.getElementById("checkout-discount").textContent = "−" + formatPrice(totals.discount);
    document.getElementById("checkout-discount-row").hidden = totals.discount === 0;
    document.getElementById("checkout-shipping").textContent = shipping.cost === 0 ? "Sin cargo" : formatPrice(shipping.cost);
    document.getElementById("checkout-total").textContent = formatPrice(total);

    const installmentRadio = form.querySelector('input[name="payment"][value="card-three"]');
    const installmentChoice = document.getElementById("installment-choice");
    installmentRadio.disabled = !eligibleForInstallments;
    installmentChoice.classList.toggle("is-disabled", !eligibleForInstallments);
    document.getElementById("installment-choice-note").textContent = eligibleForInstallments
      ? "3 cuotas sin interés · " + installmentCurrency.format(total / 3) + " cada una"
      : "Disponible en compras desde $50.000";
    if (!eligibleForInstallments && installmentRadio.checked) {
      form.querySelector('input[name="payment"][value="card-once"]').checked = true;
    }
    document.getElementById("checkout-installment-message").textContent = eligibleForInstallments
      ? "Tu compra alcanza el mínimo para pagar en 3 cuotas sin interés."
      : "Las 3 cuotas sin interés se habilitan desde $50.000 en productos, luego de descuentos.";
  }

  function getOrder() {
    const formData = new FormData(form);
    const shipping = SHIPPING_OPTIONS[formData.get("shipping")];
    const paymentKey = formData.get("payment");
    const totals = getTotals();
    const shippingAddress = shipping.addressRequired
      ? [formData.get("address"), formData.get("city"), formData.get("postalCode")].join(", ")
      : "Retiro por el local · La Plata";
    const paymentLabels = {
      "card-once": "Tarjeta de crédito · 1 pago (simulado)",
      "card-three": "Tarjeta de crédito · 3 cuotas sin interés (simulado)",
      transfer: "Transferencia bancaria (simulada)"
    };

    return {
      number: "GELA-" + Date.now().toString(36).toUpperCase(),
      createdAt: new Date().toISOString(),
      customer: {
        name: formData.get("name"),
        email: formData.get("email"),
        phone: formData.get("phone")
      },
      shipping: {
        label: shipping.label,
        cost: shipping.cost,
        address: shippingAddress
      },
      payment: {
        label: paymentLabels[paymentKey],
        installments: paymentKey === "card-three" ? 3 : 1
      },
      items: cartState.items.map(function (item) {
        return {
          title: item.title,
          variant: item.variant || "",
          quantity: item.quantity,
          price: item.price
        };
      }),
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.merchandiseTotal + shipping.cost
    };
  }

  function submitOrder(event) {
    event.preventDefault();
    setFeedback("");
    if (!form.reportValidity()) {
      return;
    }

    cartState = readCart();
    if (!cartState || cartState.items.length === 0) {
      setFeedback("El carrito está vacío o no se pudo leer. Volvé al carrito e intentá nuevamente.");
      return;
    }

    const selectedPayment = form.elements.payment.value;
    if (selectedPayment === "card-three" && getTotals().merchandiseTotal < INSTALLMENT_MINIMUM) {
      setFeedback("Las 3 cuotas sin interés requieren $50.000 en productos después de descuentos.");
      return;
    }

    try {
      sessionStorage.setItem(ORDER_KEY, JSON.stringify(getOrder()));
      localStorage.removeItem(CART_KEY);
    } catch (error) {
      console.error("No se pudo guardar la confirmación de compra.", error);
      setFeedback("No se pudo completar la simulación en este navegador. Revisá el almacenamiento e intentá otra vez.");
      return;
    }

    window.location.href = "./compra-confirmada.html";
  }

  cartState = readCart();
  if (!cartState) {
    setFeedback("No se pudo leer el carrito en este navegador.");
    form.querySelector("button[type='submit']").disabled = true;
    return;
  }
  if (cartState.items.length === 0) {
    window.location.replace("./carrito.html");
    return;
  }

  renderItems();
  updateCheckout();
  form.addEventListener("change", updateCheckout);
  form.addEventListener("submit", submitOrder);
  window.addEventListener("storage", function (event) {
    if (event.key === CART_KEY) {
      window.location.reload();
    }
  });
})();
