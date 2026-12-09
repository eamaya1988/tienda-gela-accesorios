(function () {
  const ORDER_KEY = "gela-last-order-v1";
  const currency = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  });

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

  function formatPrice(amount) {
    return currency.format(amount);
  }

  function readOrder() {
    try {
      return JSON.parse(sessionStorage.getItem(ORDER_KEY) || "null");
    } catch (error) {
      console.error("No se pudo leer la confirmación del pedido.", error);
      return null;
    }
  }

  function hasValidOrder(order) {
    return order &&
      typeof order.number === "string" &&
      order.customer &&
      typeof order.customer.name === "string" &&
      typeof order.customer.email === "string" &&
      order.shipping &&
      typeof order.shipping.label === "string" &&
      order.payment &&
      typeof order.payment.label === "string" &&
      Array.isArray(order.items) &&
      Number.isFinite(order.subtotal) &&
      Number.isFinite(order.total);
  }

  function renderItems(items) {
    const list = document.getElementById("order-items");
    items.forEach(function (item) {
      if (!item || typeof item.title !== "string" || !Number.isFinite(item.price) || !Number.isFinite(item.quantity)) {
        return;
      }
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

  const order = readOrder();
  if (!hasValidOrder(order)) {
    document.getElementById("order-not-found").hidden = false;
    return;
  }

  document.getElementById("order-confirmation").hidden = false;
  document.getElementById("order-number").textContent = order.number;
  const orderDate = new Date(order.createdAt);
  const dateElement = document.getElementById("order-date");
  if (Number.isNaN(orderDate.getTime())) {
    dateElement.textContent = "";
  } else {
    dateElement.dateTime = orderDate.toISOString();
    dateElement.textContent = new Intl.DateTimeFormat("es-AR", {
      dateStyle: "long",
      timeStyle: "short"
    }).format(orderDate);
  }

  renderItems(order.items);
  document.getElementById("order-shipping").textContent = order.shipping.label;
  document.getElementById("order-address").textContent = order.shipping.address || "A coordinar";
  document.getElementById("order-payment").textContent = order.payment.label;
  document.getElementById("order-email").textContent = order.customer.email;
  document.getElementById("order-subtotal").textContent = formatPrice(order.subtotal);
  document.getElementById("order-shipping-cost").textContent = order.shipping.cost === 0
    ? "Sin cargo"
    : formatPrice(order.shipping.cost);
  document.getElementById("order-total").textContent = formatPrice(order.total);

  const discountRow = document.getElementById("order-discount-row");
  discountRow.hidden = !Number.isFinite(order.discount) || order.discount <= 0;
  if (!discountRow.hidden) {
    document.getElementById("order-discount").textContent = "−" + formatPrice(order.discount);
  }
})();
