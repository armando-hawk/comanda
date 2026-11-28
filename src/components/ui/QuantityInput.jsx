function numericValue(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export default function QuantityInput({ value, onChange, min = 0, ariaLabel = 'Cantidad', unit, placeholder = '0', required = false }) {
  // El control conserva el valor vacío durante la edición y sólo aplica el paso al usar los botones.
  function changeBy(delta) {
    const current = numericValue(value) ?? 0
    const next = Math.max(min, current + delta)
    if (next !== current) onChange(next)
  }

  return <div className="quantity-input"><input aria-label={ariaLabel} type="number" inputMode="decimal" step="any" min={min} placeholder={placeholder} required={required} value={value} onChange={(event) => onChange(event.target.value)} /><div className="quantity-stepper"><button type="button" aria-label={`Disminuir ${ariaLabel}`} onClick={() => changeBy(-1)}>−</button><button type="button" aria-label={`Aumentar ${ariaLabel}`} onClick={() => changeBy(1)}>+</button></div>{unit && <span className="quantity-unit">{unit}</span>}</div>
}
