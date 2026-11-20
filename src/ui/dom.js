export function el(tag, attributes = {}, children = []) {
  const node = document.createElement(tag)
  Object.entries(attributes).forEach(([key, value]) => {
    if (key === 'class') node.className = value
    else if (key === 'text') node.textContent = value
    else if (key === 'html') node.innerHTML = value
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), (event) => {
      const active = document.activeElement
      const focusState = active && active !== document.body && ['INPUT', 'TEXTAREA'].includes(active.tagName) && active.name ? { name: active.name, start: active.selectionStart, end: active.selectionEnd } : null
      value(event)
      if (focusState) requestAnimationFrame(() => {
        const replacement = document.querySelector(`[name="${focusState.name}"]`)
        if (replacement && document.body.contains(replacement)) { replacement.focus(); replacement.setSelectionRange?.(focusState.start, focusState.end) }
      })
    })
    else if (typeof value === 'boolean') { if (value) node.setAttribute(key, '') }
    else if (value !== undefined && value !== null) node.setAttribute(key, String(value))
  })
  children.flat().filter(Boolean).forEach((child) => node.append(child.nodeType ? child : document.createTextNode(String(child))))
  return node
}

export function clear(node) {
  node.replaceChildren()
  return node
}

export function addClass(node, value) { node.classList.add(value); return node }
export function text(value) { return document.createTextNode(value ?? '') }
