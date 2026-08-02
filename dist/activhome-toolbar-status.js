// Activhome Toolbar Status - v0.1.0
// No build, no dependency.
//
// Type: custom:activhome-toolbar-status
//
// Current categories:
// - lights: light.* entities with state "on"
//
// Ready for future categories:
// - covers, openings, media, climate, etc.
//
// Minimal config:
// type: custom:activhome-toolbar-status
//
// Optional config:
// type: custom:activhome-toolbar-status
// categories:
//   - id: lights
//     exclude:
//       - light.toutes_les_lumieres
//
// Global include/exclude are also supported for backward compatibility:
// type: custom:activhome-toolbar-status
// include:
//   - light.cuisine
// exclude:
//   - light.toutes_les_lumieres

const AH_TOOLBAR_TAG = "activhome-toolbar-status";
const AH_TOOLBAR_DIALOG_TAG = "activhome-toolbar-status-dialog";

const AH_STATUS_CATEGORIES = [
  {
    id: "lights",
    title: "Lumières allumées",
    icon: "mdi:lightbulb",
    inactiveIcon: "mdi:lightbulb-off-outline",
    domains: ["light"],

    isActive: ({ state }) => state === "on",

    action: {
      domain: "light",
      service: "turn_off",
      label: "OFF",
    },

    stateLabel: "Lumière · Allumée",
  },
];

function ahSafeArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function ahEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function ahFriendlyName(hass, entityId) {
  return hass?.states?.[entityId]?.attributes?.friendly_name || entityId;
}

function ahFireEvent(node, type, detail = {}) {
  const event = new CustomEvent(type, {
    bubbles: true,
    composed: true,
    detail,
  });

  node.dispatchEvent(event);
}

function ahOpenMoreInfo(host, entityId) {
  if (!entityId) return;

  const root =
    document.querySelector("home-assistant") ||
    document.querySelector("home-assistant-main") ||
    document.querySelector("hui-root") ||
    document.body;

  ahFireEvent(root || host, "hass-more-info", { entityId });
}

function ahDomainOf(entityId) {
  return String(entityId || "").split(".")[0] || "";
}

function ahFindCategoryConfig(config, categoryId) {
  return ahSafeArray(config?.categories).find(
    (item) => item && item.id === categoryId
  ) || {};
}

class ActivhomeToolbarStatusDialog extends HTMLElement {
  constructor() {
    super();

    this.attachShadow({ mode: "open" });

    this._hass = null;
    this._category = null;
    this._entities = [];

    this._onBackdrop = this._onBackdrop.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  show({ hass, category, entities }) {
    this._hass = hass;
    this._category = category;
    this._entities = ahSafeArray(entities);

    this._render();

    document.addEventListener("keydown", this._onKeyDown, true);
  }

  close() {
    document.removeEventListener("keydown", this._onKeyDown, true);
    this.remove();
  }

  _onKeyDown(event) {
    if (event.key === "Escape") this.close();
  }

  _onBackdrop(event) {
    if (event.target?.classList?.contains("backdrop")) {
      this.close();
    }
  }

  _removeEntity(entityId) {
    this._entities = this._entities.filter((id) => id !== entityId);

    if (!this._entities.length) {
      this.close();
      return;
    }

    this._render();
  }

  _callCategoryAction(entityId) {
    const action = this._category?.action;

    if (!action?.domain || !action?.service || !this._hass) return;

    this._hass.callService(action.domain, action.service, {
      entity_id: entityId,
    });

    this._removeEntity(entityId);
  }

  _render() {
    const category = this._category || {};
    const title = category.title || "Détails";
    const icon = category.icon || "mdi:information-outline";
    const stateLabel = category.stateLabel || "Actif";
    const actionLabel = category.action?.label || "ACTION";

    const rows = this._entities
      .map((entityId) => {
        const name = ahFriendlyName(this._hass, entityId);

        return `
          <div class="row">
            <button
              class="entity"
              type="button"
              data-action="more-info"
              data-entity="${ahEscapeHtml(entityId)}"
              title="${ahEscapeHtml(entityId)}"
            >
              <ha-icon icon="${ahEscapeHtml(icon)}"></ha-icon>

              <span class="labels">
                <span class="name">${ahEscapeHtml(name)}</span>
                <span class="state">${ahEscapeHtml(stateLabel)}</span>
              </span>
            </button>

            <button
              class="quick"
              type="button"
              data-action="quick"
              data-entity="${ahEscapeHtml(entityId)}"
            >
              ${ahEscapeHtml(actionLabel)}
            </button>
          </div>
        `;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          all: initial;
          font-family: var(
            --paper-font-body1_-_font-family,
            Roboto,
            sans-serif
          );
          color: var(--primary-text-color, #fff);
        }

        .backdrop {
          position: fixed;
          inset: 0;
          z-index: 9999;

          display: flex;
          align-items: center;
          justify-content: center;

          padding: 18px;
          box-sizing: border-box;

          background: rgba(0, 0, 0, 0.48);
        }

        .panel {
          width: min(520px, 100%);
          max-height: min(72vh, 600px);
          overflow: auto;

          box-sizing: border-box;

          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.15);

          background: rgba(20, 20, 20, 0.88);

          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.48);

          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }

        .header {
          position: sticky;
          top: 0;
          z-index: 1;

          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;

          padding: 14px;

          border-bottom: 1px solid rgba(255, 255, 255, 0.10);

          background: rgba(20, 20, 20, 0.92);

          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }

        .title {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .title strong {
          font-size: 18px;
          line-height: 1.2;
          font-weight: 500;
        }

        .title span {
          font-size: 13px;
          opacity: 0.72;
        }

        .close {
          width: 36px;
          height: 36px;

          border: 0;
          border-radius: 10px;

          background: transparent;
          color: inherit;

          cursor: pointer;
          font-size: 20px;
        }

        .close:hover {
          background: rgba(255, 255, 255, 0.08);
        }

        .list {
          padding: 8px;
        }

        .row {
          display: flex;
          align-items: center;
          gap: 8px;

          min-height: 52px;
          border-radius: 12px;
        }

        .row:hover {
          background: rgba(255, 255, 255, 0.055);
        }

        .entity {
          flex: 1;
          min-width: 0;

          display: flex;
          align-items: center;
          gap: 10px;

          padding: 10px;

          border: 0;
          background: transparent;
          color: inherit;

          text-align: left;
          cursor: pointer;
        }

        .entity ha-icon {
          flex: 0 0 auto;
          --mdc-icon-size: 22px;
          color: var(
            --state-icon-active-color,
            var(--amber-color, #ffc107)
          );
        }

        .labels {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .name,
        .state {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .name {
          font-size: 14px;
        }

        .state {
          font-size: 12px;
          opacity: 0.70;
        }

        .quick {
          flex: 0 0 auto;

          height: 32px;
          min-width: 48px;

          margin-right: 10px;
          padding: 0 10px;

          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.14);

          background: rgba(255, 255, 255, 0.06);
          color: inherit;

          cursor: pointer;
          font-size: 12px;
        }

        .quick:hover {
          background: rgba(255, 255, 255, 0.11);
        }

        button {
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          outline: none;
        }
      </style>

      <div class="backdrop" role="dialog" aria-modal="true">
        <div class="panel">
          <div class="header">
            <div class="title">
              <strong>${ahEscapeHtml(title)}</strong>
              <span>${this._entities.length} élément(s)</span>
            </div>

            <button
              class="close"
              type="button"
              data-action="close"
              title="Fermer"
            >
              ✕
            </button>
          </div>

          <div class="list">${rows}</div>
        </div>
      </div>
    `;

    this.shadowRoot
      .querySelector(".backdrop")
      ?.addEventListener("click", this._onBackdrop);

    this.shadowRoot.querySelectorAll("[data-action]").forEach((element) => {
      element.addEventListener("click", (event) => {
        event.stopPropagation();

        const action = element.getAttribute("data-action");
        const entityId = element.getAttribute("data-entity");

        if (action === "close") {
          this.close();
          return;
        }

        if (action === "more-info" && entityId) {
          this.close();

          setTimeout(() => {
            ahOpenMoreInfo(this, entityId);
          }, 0);

          return;
        }

        if (action === "quick" && entityId) {
          this._callCategoryAction(entityId);
        }
      });
    });
  }
}

if (!customElements.get(AH_TOOLBAR_DIALOG_TAG)) {
  customElements.define(
    AH_TOOLBAR_DIALOG_TAG,
    ActivhomeToolbarStatusDialog
  );
}

class ActivhomeToolbarStatus extends HTMLElement {
  constructor() {
    super();

    this.attachShadow({ mode: "open" });

    this._config = {};
    this._hass = null;
    this._activeCategories = [];
    this._signature = "";
  }

  static getStubConfig() {
    return {};
  }

  static getConfigElement() {
    return null;
  }

  setConfig(config) {
    this._config = {
      include: ahSafeArray(config?.include),
      exclude: ahSafeArray(config?.exclude),
      categories: ahSafeArray(config?.categories),
    };

    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() {
    return 0;
  }

  _isPreviewOrEditMode() {
    return Boolean(
      this.closest(
        [
          "hui-card-element-editor",
          "hui-card-preview",
          "hui-dialog-edit-card",
          "hui-card-options",
        ].join(",")
      )
    );
  }

  _collectCategoryEntities(category) {
    if (!this._hass?.states) return [];

    const categoryConfig = ahFindCategoryConfig(
      this._config,
      category.id
    );

    if (categoryConfig.enabled === false) {
      return [];
    }

    const include = new Set(
      ahSafeArray(
        categoryConfig.include?.length
          ? categoryConfig.include
          : this._config.include
      )
    );

    const exclude = new Set([
      ...ahSafeArray(this._config.exclude),
      ...ahSafeArray(categoryConfig.exclude),
    ]);

    const useInclude = include.size > 0;

    return Object.entries(this._hass.states)
      .filter(([entityId]) => {
        return category.domains.includes(ahDomainOf(entityId));
      })
      .filter(([entityId]) => {
        return !useInclude || include.has(entityId);
      })
      .filter(([entityId]) => {
        return !exclude.has(entityId);
      })
      .filter(([entityId, stateObj]) => {
        return category.isActive({
          entityId,
          state: stateObj.state,
          attributes: stateObj.attributes || {},
          hass: this._hass,
        });
      })
      .map(([entityId]) => entityId)
      .sort((a, b) => {
        return ahFriendlyName(this._hass, a).localeCompare(
          ahFriendlyName(this._hass, b),
          "fr",
          { sensitivity: "base" }
        );
      });
  }

  _collectActiveCategories() {
    return AH_STATUS_CATEGORIES
      .map((category) => {
        const entities = this._collectCategoryEntities(category);

        return {
          ...category,
          entities,
          count: entities.length,
        };
      })
      .filter((category) => category.count > 0);
  }

  _update() {
    if (!this.shadowRoot || !this._config) return;

    const activeCategories = this._collectActiveCategories();

    const signature = activeCategories
      .map((category) => {
        return `${category.id}:${category.entities.join("|")}`;
      })
      .join("::");

    if (
      signature === this._signature &&
      this.shadowRoot.childNodes.length
    ) {
      this._activeCategories = activeCategories;
      return;
    }

    this._signature = signature;
    this._activeCategories = activeCategories;

    this._render();
  }

  _render() {
    const categories = this._activeCategories || [];
    const preview = this._isPreviewOrEditMode();

    const chipsHtml = categories
      .map((category) => {
        return `
          <button
            class="chip"
            type="button"
            data-category-id="${ahEscapeHtml(category.id)}"
            title="${category.count} élément(s) actif(s)"
            aria-label="${category.count} élément(s) actif(s)"
          >
            <ha-icon icon="${ahEscapeHtml(category.icon)}"></ha-icon>
            <span class="count">${category.count}</span>
          </button>
        `;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          --stack-card-gap: 0;

          position: fixed;
          top: 10px;
          left: 0;
          right: 0;
          z-index: 5;

          display: ${categories.length || preview ? "flex" : "none"};
          justify-content: center;
          gap: 6px;

          width: fit-content;

          margin-left: auto;
          margin-right: auto;

          pointer-events: none;
        }

        :host-context(hui-card-preview),
        :host-context(hui-card-element-editor),
        :host-context(hui-dialog-edit-card) {
          position: relative;
          top: auto;
          left: auto;
          right: auto;
          z-index: auto;

          margin: 0;
        }

        .chip {
          pointer-events: auto;

          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;

          height: 36px;
          min-width: 42px;

          padding: 0 10px;
          box-sizing: border-box;

          border: 0;
          border-radius: 12px;

          background: var(
            --ha-card-background,
            var(
              --card-background-color,
              rgba(30, 30, 30, 0.92)
            )
          );

          color: var(--primary-text-color, #fff);

          box-shadow: var(
            --ha-card-box-shadow,
            0 2px 5px rgba(0, 0, 0, 0.35)
          );

          cursor: pointer;
          font: inherit;

          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }

        .chip:hover {
          filter: brightness(1.08);
        }

        .chip ha-icon {
          --mdc-icon-size: 22px;

          color: var(
            --state-icon-active-color,
            var(--amber-color, #ffc107)
          );
        }

        .count {
          min-width: 10px;

          font-size: 14px;
          line-height: 1;
          font-weight: 600;
          text-align: center;
        }

        .previewText {
          pointer-events: auto;

          display: inline-flex;
          align-items: center;
          gap: 6px;

          height: 36px;
          padding: 0 10px;

          border-radius: 12px;

          background: var(
            --ha-card-background,
            var(
              --card-background-color,
              rgba(30, 30, 30, 0.92)
            )
          );

          font-size: 12px;
          opacity: 0.72;
        }
      </style>

      ${
        chipsHtml ||
        (
          preview
            ? `<div class="previewText">Aucun élément actif</div>`
            : ""
        )
      }
    `;

    this.shadowRoot
      .querySelectorAll("[data-category-id]")
      .forEach((chip) => {
        chip.addEventListener("click", () => {
          const categoryId = chip.getAttribute("data-category-id");

          const category = this._activeCategories.find(
            (item) => item.id === categoryId
          );

          if (
            !category ||
            !category.entities.length ||
            !this._hass
          ) {
            return;
          }

          const dialog = document.createElement(
            AH_TOOLBAR_DIALOG_TAG
          );

          document.body.appendChild(dialog);

          dialog.show({
            hass: this._hass,
            category,
            entities: [...category.entities],
          });
        });
      });
  }
}

if (!customElements.get(AH_TOOLBAR_TAG)) {
  customElements.define(
    AH_TOOLBAR_TAG,
    ActivhomeToolbarStatus
  );
}

window.customCards = window.customCards || [];

window.customCards.push({
  type: AH_TOOLBAR_TAG,
  name: "Activhome – Toolbar Status",
  description:
    "Affiche dans la barre supérieure le nombre d’éléments actifs par catégorie.",
  preview: true,
});

console.info(
  "%c ACTIVHOME %c Toolbar Status v0.2.0 ",
  "background:#ffc107;color:#111;font-weight:bold;padding:2px 5px;border-radius:3px 0 0 3px;",
  "background:#222;color:#fff;padding:2px 5px;border-radius:0 3px 3px 0;"
);
