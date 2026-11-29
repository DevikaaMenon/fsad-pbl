import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Icon from './Icon.jsx';

// Holds the values being edited and hands them to the parent (onApply).
// Dropdowns and dates apply straight away; text boxes apply after a short pause.
export default function FilterForm({ fields, initialValues, onApply }) {
  const [values, setValues] = useState(initialValues);
  const typing = useRef(null);

  useEffect(() => () => clearTimeout(typing.current), []);

  function handleChange(e) {
    const next = { ...values, [e.target.name]: e.target.value };
    setValues(next);
    clearTimeout(typing.current);
    if (e.target.tagName === 'SELECT' || e.target.type === 'date') onApply(next);
    else typing.current = setTimeout(() => onApply(next), 400);
  }

  function handleSubmit(e) {
    e.preventDefault();
    clearTimeout(typing.current);
    onApply(values);
  }

  function handleClear() {
    const empty = {};
    fields.forEach((f) => { empty[f.name] = f.clearTo ?? ''; });
    setValues(empty);
    onApply(empty);
  }

  const dirty = fields.some((f) => (values[f.name] || '') !== (f.clearTo ?? ''));

  return (
    <form className="filters" onSubmit={handleSubmit} role="search">
      {fields.map((field) => (
        <label key={field.name} className={`filter${field.wide ? ' filter-wide' : ''}${!field.options && field.type !== 'date' ? ' filter-search' : ''}`}>
          <span>{field.label}</span>
          {field.options ? (
            <select name={field.name} value={values[field.name] || ''} onChange={handleChange}>
              {!field.noAll && <option value="">{field.allLabel || 'All'}</option>}
              {field.options.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          ) : (
            <>
              {field.type !== 'date' && <Icon name="search" size={15} />}
              <input
                name={field.name}
                type={field.type || 'search'}
                value={values[field.name] || ''}
                onChange={handleChange}
                placeholder={field.placeholder}
              />
            </>
          )}
        </label>
      ))}
      {dirty && (
        <div className="filter-buttons">
          <button type="button" className="btn btn-ghost" onClick={handleClear}><Icon name="x" size={15} /> Clear filters</button>
        </div>
      )}
    </form>
  );
}

FilterForm.propTypes = {
  fields: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      type: PropTypes.string,
      placeholder: PropTypes.string,
      wide: PropTypes.bool,
      noAll: PropTypes.bool,
      allLabel: PropTypes.string,
      clearTo: PropTypes.string,
      options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string, label: PropTypes.string })),
    })
  ).isRequired,
  initialValues: PropTypes.object.isRequired,
  onApply: PropTypes.func.isRequired,
};

export function toOptions(list) {
  return list.map((item) => ({ value: item, label: item }));
}

// turn submitted filter values into search params, dropping empty ones
export function cleanParams(values) {
  const out = {};
  Object.entries(values).forEach(([k, v]) => { if (v) out[k] = v; });
  return out;
}
