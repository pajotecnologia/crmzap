import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { GoogleCalendarBrandIcon } from "../BrainMcpDialog/BrainMcpBrandIcons";
import { normalizeGoogleHex } from "../../utils/googleCalendarColors";

export default function GoogleCalendarSyncPanel({
  connected,
  accountEmail,
  calendars = [],
  hiddenCalendarIds = [],
  onToggleCalendar,
  showGoogleCalendar,
  onToggleShow,
  onSyncNow,
  syncing = false,
  error = "",
  eventCount = 0,
  isDark = false,
}) {
  const hiddenSet = new Set(hiddenCalendarIds || []);

  return (
    <div className={`google-sync-panel${isDark ? " google-sync-panel--dark" : ""}`}>
      <div className="google-sync-panel__header">
        <div className="google-sync-panel__icon-wrap">
          <GoogleCalendarBrandIcon size={28} />
        </div>
        <div className="google-sync-panel__titles">
          <span className="google-sync-panel__eyebrow">Google Agenda</span>
          <h3 className="google-sync-panel__title">Google Calendar</h3>
        </div>
        {connected ? (
          <span className="google-sync-panel__status google-sync-panel__status--on">
            <span className="google-sync-panel__dot" />
            Ativo
          </span>
        ) : (
          <span className="google-sync-panel__status">Off</span>
        )}
      </div>

      {connected ? (
        <>
          <p className="google-sync-panel__account" title={accountEmail}>
            {accountEmail}
          </p>
          <p className="google-sync-panel__desc">
            Eventos do Google Calendar aparecem automaticamente aqui e atualizam ao voltar para a aba.
          </p>
          {error ? (
            <p className="google-sync-panel__error">{error}</p>
          ) : null}
          {eventCount > 0 ? (
            <p className="google-sync-panel__meta">
              {eventCount} evento{eventCount !== 1 ? "s" : ""} do Google neste período
            </p>
          ) : (
            <p className="google-sync-panel__meta">
              Nenhum evento avulso do Google neste período
            </p>
          )}
          <label className="google-sync-panel__switch-row">
            <span>Exibir eventos Google</span>
            <span className="google-sync-panel__switch">
              <input
                type="checkbox"
                checked={showGoogleCalendar}
                onChange={(e) => onToggleShow(e.target.checked)}
              />
              <span className="google-sync-panel__switch-slider" />
            </span>
          </label>
          {showGoogleCalendar && Array.isArray(calendars) && calendars.length > 0 ? (
            <div className="google-sync-panel__calendars">
              <span className="google-sync-panel__calendars-title">
                Agendas ({calendars.length})
              </span>
              <div className="google-sync-panel__calendars-list">
                {calendars.map((cal) => {
                  const color = normalizeGoogleHex(cal.backgroundColor);
                  const visible = !hiddenSet.has(cal.id);
                  return (
                    <label
                      key={cal.id}
                      className={`google-sync-panel__cal-row${
                        visible ? "" : " google-sync-panel__cal-row--off"
                      }`}
                      title={cal.summary}
                    >
                      <input
                        type="checkbox"
                        checked={visible}
                        onChange={() =>
                          typeof onToggleCalendar === "function" &&
                          onToggleCalendar(cal.id)
                        }
                        className="google-sync-panel__cal-check"
                      />
                      <span
                        className="google-sync-panel__cal-swatch"
                        style={{ backgroundColor: color }}
                      />
                      <span className="google-sync-panel__cal-name">
                        {cal.summary}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}
          {typeof onSyncNow === "function" ? (
            <button
              type="button"
              className="google-sync-panel__refresh"
              onClick={onSyncNow}
              disabled={syncing}
            >
              {syncing ? "Sincronizando..." : "Sincronizar agora"}
            </button>
          ) : null}
        </>
      ) : (
        <>
          <p className="google-sync-panel__desc">
            Conecte para sincronizar sua agenda Google aqui.
          </p>
          {error ? (
            <p className="google-sync-panel__error">{error}</p>
          ) : null}
          <RouterLink
            to="/connections/google-calendar/manage"
            className="google-sync-panel__cta"
          >
            Conectar Google Agenda
          </RouterLink>
        </>
      )}
    </div>
  );
}
