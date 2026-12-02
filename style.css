:root {
  --bg-dark: #111317;
  --bg-panel: #1a1d24;
  --bg-card: #232832;
  --border: #303744;
  --accent: #f59e0b;
  --accent-hover: #d97706;
  --green: #10b981;
  --blue: #3b82f6;
  --text: #f3f4f6;
  --muted: #9ca3af;
  --danger: #ef4444;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  background: var(--bg-dark);
  color: var(--text);
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.hidden {
  display: none !important;
}

/* Nagłówek */
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
  gap: 12px;
  flex-wrap: wrap;
  z-index: 1000;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-icon {
  font-size: 1.6rem;
}

.status-pill {
  display: inline-block;
  font-size: 0.72rem;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--muted);
  margin-left: 6px;
  vertical-align: middle;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

/* Przyciski i pola formularzy */
button, input, select, textarea {
  font: inherit;
}

.btn-primary {
  background: var(--accent);
  color: #111;
  font-weight: 600;
  border: none;
  padding: 7px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-primary:hover {
  background: var(--accent-hover);
}

.btn-secondary {
  background: var(--bg-card);
  color: var(--text);
  border: 1px solid var(--border);
  padding: 6px 11px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.86rem;
}

.btn-secondary:hover {
  border-color: var(--muted);
}

.btn-secondary.active-wish {
  border-color: var(--blue);
  background: rgba(59, 130, 246, 0.18);
  color: #93c5fd;
}

.btn-danger {
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
  border: 1px solid rgba(239, 68, 68, 0.4);
  padding: 6px 11px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.84rem;
}

.btn-danger:hover {
  background: rgba(239, 68, 68, 0.25);
}

.full-width {
  width: 100%;
}

input, select, textarea {
  width: 100%;
  background: var(--bg-dark);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 9px 12px;
  outline: none;
}

input:focus, select:focus, textarea:focus {
  border-color: var(--accent);
}

.code-box {
  font-family: monospace;
  font-size: 0.78rem;
  word-break: break-all;
}

/* Baner dodawania */
.add-banner {
  background: #78350f;
  color: #fef3c7;
  padding: 8px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
}

/* Układ główny */
.layout {
  display: flex;
  flex: 1;
  min-height: 0;
}

.sidebar {
  width: 400px;
  max-width: 100%;
  background: var(--bg-panel);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

#list-view {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.filters {
  padding: 12px;
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.bar-list {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  transition: border-color 0.15s;
}

.bar-card:hover {
  border-color: var(--accent);
}

.bar-card h3 {
  font-size: 0.96rem;
  margin-bottom: 3px;
}

.bar-meta {
  font-size: 0.8rem;
  color: var(--muted);
}

.score-badge {
  min-width: 58px;
  text-align: center;
  padding: 6px 8px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.9rem;
  background: var(--bg-dark);
  border: 1px solid var(--border);
}

.score-badge.high {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.4);
}

.score-badge.mid {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.4);
}

.score-badge.wish {
  background: rgba(59, 130, 246, 0.15);
  color: #93c5fd;
  border-color: rgba(59, 130, 246, 0.4);
}

/* Widok szczegółów baru */
.detail-view {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-top-actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-header h2 {
  font-size: 1.25rem;
  margin-top: 10px;
}

.summary-box {
  background: var(--bg-card);
  border-radius: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cat-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.84rem;
}

.cat-row-top {
  display: flex;
  justify-content: space-between;
}

.progress-track {
  height: 6px;
  background: var(--bg-dark);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 999px;
}

/* Formularz oceny */
.rating-box {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rate-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.86rem;
}

.star-buttons {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.star-btn {
  flex: 1;
  min-width: 40px;
  padding: 6px 4px;
  background: var(--bg-dark);
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.82rem;
}

.star-btn.active {
  background: var(--accent);
  color: #111;
  border-color: var(--accent);
}

/* Mapa i znaczniki */
.map-wrapper {
  flex: 1;
  position: relative;
}

#map {
  width: 100%;
  height: 100%;
}

.map-pin {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 7px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.78rem;
  background: #1f2937;
  color: #e5e7eb;
  border: 2px solid #6b7280;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  white-space: nowrap;
}

.map-pin.rated-high {
  background: #065f46;
  color: #ecfdf5;
  border-color: #34d399;
}

.map-pin.rated-mid {
  background: #78350f;
  color: #fef3c7;
  border-color: #fbbf24;
}

.map-pin.wish-pin {
  background: #1e3a8a;
  color: #dbeafe;
  border-color: #60a5fa;
}

/* Modale */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 2000;
}

.modal-card {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px;
  width: 100%;
  max-width: 390px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: center;
}

.modal-card form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.modal-card label {
  font-size: 0.83rem;
  color: var(--muted);
}

.modal-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 4px;
}

.logo-big {
  font-size: 2.6rem;
}

.muted {
  color: var(--muted);
  font-size: 0.86rem;
  line-height: 1.4;
}

.error-msg {
  color: var(--danger);
  font-size: 0.83rem;
}

/* Widok mobilny */
@media (max-width: 768px) {
  .layout {
    flex-direction: column-reverse;
  }
  .sidebar {
    width: 100%;
    height: 55vh;
    border-right: none;
    border-top: 1px solid var(--border);
  }
  .map-wrapper {
    height: 45vh;
  }
}