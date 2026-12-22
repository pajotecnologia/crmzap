import React, { useMemo, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Typography,
  Chip,
  Box,
} from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import {
  BookOpen,
  HelpCircle,
  Sparkles,
  PlusCircle,
  CheckCircle2,
  Wrench,
  X,
  ArrowUpRight,
} from "lucide-react";
import { RELEASE_NOTES, LATEST_RELEASE_VERSION } from "../../data/releaseNotes";

const TYPE_META = {
  added: {
    label: "Acrescentado",
    color: "#059669",
    bg: "rgba(16, 185, 129, 0.12)",
    Icon: PlusCircle,
  },
  fixed: {
    label: "Corrigido",
    color: "#2563EB",
    bg: "rgba(37, 99, 235, 0.12)",
    Icon: CheckCircle2,
  },
  improved: {
    label: "Melhorado",
    color: "#7C3AED",
    bg: "rgba(124, 58, 237, 0.12)",
    Icon: Wrench,
  },
};

const useStyles = makeStyles((theme) => {
  const isDark = theme.palette.type === "dark";
  return {
    paper: {
      borderRadius: 16,
      maxWidth: 680,
      backgroundColor: isDark ? theme.palette.background.paper : "#ffffff",
    },
    dialogTitle: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      padding: "16px 20px",
    },
    titleRow: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      minWidth: 0,
    },
    titleBadgeIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)",
      color: "#ffffff",
      flexShrink: 0,
    },
    versionPill: {
      height: 22,
      fontSize: 11.5,
      fontWeight: 700,
      backgroundColor: isDark ? "rgba(59,130,246,0.2)" : "#EFF6FF",
      color: isDark ? "#93C5FD" : "#1D4ED8",
    },
    filterBar: {
      display: "flex",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
      marginBottom: 14,
    },
    filterChip: {
      borderRadius: 999,
      fontWeight: 600,
      fontSize: 12,
    },
    releaseCard: {
      borderRadius: 12,
      border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "#E2E8F0"}`,
      backgroundColor: isDark ? "rgba(255,255,255,0.02)" : "#F8FAFC",
      padding: "14px 16px",
      marginBottom: 14,
      "&:last-child": {
        marginBottom: 0,
      },
    },
    releaseCardLatest: {
      borderColor: isDark ? "rgba(59,130,246,0.55)" : "#93C5FD",
      backgroundColor: isDark ? "rgba(37,99,235,0.08)" : "#F8FBFF",
    },
    releaseHeader: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 6,
    },
    releaseHeaderLeft: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    latestTag: {
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      padding: "2px 8px",
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 700,
      backgroundColor: "#2563EB",
      color: "#ffffff",
    },
    dateText: {
      fontSize: 12,
      color: isDark ? "rgba(255,255,255,0.6)" : "#64748B",
      fontWeight: 500,
    },
    releaseTitle: {
      fontWeight: 700,
      fontSize: 15,
      color: isDark ? "#F8FAFC" : "#0F172A",
    },
    releaseSummary: {
      fontSize: 13,
      color: isDark ? "rgba(255,255,255,0.72)" : "#475569",
      marginBottom: 12,
      lineHeight: 1.45,
    },
    itemList: {
      display: "flex",
      flexDirection: "column",
      gap: 8,
    },
    itemRow: {
      display: "flex",
      alignItems: "flex-start",
      gap: 10,
      padding: "9px 10px",
      borderRadius: 10,
      backgroundColor: isDark ? "rgba(15,23,42,0.55)" : "#FFFFFF",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "#E2E8F0"}`,
    },
    itemBadge: {
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      padding: "2px 8px",
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 700,
      flexShrink: 0,
      marginTop: 1,
    },
    itemTitle: {
      fontSize: 13.5,
      fontWeight: 600,
      color: isDark ? "#F1F5F9" : "#0F172A",
      lineHeight: 1.35,
    },
    itemDesc: {
      fontSize: 12.5,
      color: isDark ? "rgba(255,255,255,0.72)" : "#475569",
      marginTop: 2,
      lineHeight: 1.45,
    },
    spotlightWrap: {
      position: "fixed",
      top: 12,
      right: 16,
      zIndex: theme.zIndex.modal - 1,
      display: "flex",
      alignItems: "center",
      gap: 6,
      padding: "6px 8px 6px 10px",
      borderRadius: 999,
      background: "linear-gradient(135deg, #1D4ED8 0%, #0284C7 100%)",
      color: "#FFFFFF",
      boxShadow: "0 8px 24px rgba(37, 99, 235, 0.35), 0 0 0 2px rgba(255,255,255,0.22)",
      animation: "$spotlightSlideIn 0.35s ease-out, $spotlightGlow 2.4s ease-in-out infinite",
      maxWidth: "calc(100vw - 24px)",
      [theme.breakpoints.down("xs")]: {
        top: 8,
        right: 8,
        left: 8,
        justifyContent: "space-between",
      },
    },
    spotlightClick: {
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      border: "none",
      background: "transparent",
      color: "inherit",
      cursor: "pointer",
      padding: "2px 4px",
      fontFamily: "inherit",
      textAlign: "left",
      minWidth: 0,
    },
    spotlightIconPulse: {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    spotlightDot: {
      position: "absolute",
      top: -2,
      right: -2,
      width: 8,
      height: 8,
      borderRadius: "50%",
      backgroundColor: "#22C55E",
      boxShadow: "0 0 0 2px #1D4ED8",
      animation: "$pingDot 1.6s infinite",
    },
    spotlightBadge: {
      padding: "1px 6px",
      borderRadius: 999,
      backgroundColor: "#FACC15",
      color: "#0F172A",
      fontSize: 10,
      fontWeight: 800,
      letterSpacing: "0.03em",
      flexShrink: 0,
    },
    spotlightText: {
      fontSize: 12.5,
      fontWeight: 600,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },
    spotlightClose: {
      width: 24,
      height: 24,
      borderRadius: "50%",
      border: "none",
      background: "rgba(255,255,255,0.16)",
      color: "#FFFFFF",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
      flexShrink: 0,
      "&:hover": {
        background: "rgba(255,255,255,0.28)",
      },
    },
    "@keyframes spotlightGlow": {
      "0%, 100%": {
        boxShadow: "0 8px 22px rgba(37, 99, 235, 0.35), 0 0 0 2px rgba(255,255,255,0.2)",
      },
      "50%": {
        boxShadow: "0 10px 30px rgba(14, 165, 233, 0.55), 0 0 0 4px rgba(147,197,253,0.45)",
      },
    },
    "@keyframes spotlightSlideIn": {
      from: { opacity: 0, transform: "translateY(-10px)" },
      to: { opacity: 1, transform: "translateY(0)" },
    },
    "@keyframes pingDot": {
      "0%, 100%": { transform: "scale(1)", opacity: 1 },
      "50%": { transform: "scale(1.35)", opacity: 0.75 },
    },
  };
});

export function ChangelogSpotlightBanner({ onOpen, onDismiss }) {
  const classes = useStyles();
  return (
    <div className={classes.spotlightWrap} role="region" aria-label="Novidades da versão">
      <button type="button" className={classes.spotlightClick} onClick={onOpen}>
        <span className={classes.spotlightIconPulse} aria-hidden>
          <HelpCircle size={18} strokeWidth={2.2} />
          <span className={classes.spotlightDot} />
        </span>
        <span className={classes.spotlightBadge}>NOVO</span>
        <span className={classes.spotlightText}>
          Versão {LATEST_RELEASE_VERSION}: veja o que mudou
        </span>
        <ArrowUpRight size={15} style={{ flexShrink: 0 }} aria-hidden />
      </button>
      <button
        type="button"
        className={classes.spotlightClose}
        onClick={onDismiss}
        aria-label="Fechar aviso de novidades"
        title="Fechar aviso (o botão ? continua disponível no menu)"
      >
        <X size={13} />
      </button>
    </div>
  );
}

const ChangelogDialog = ({ open, onClose }) => {
  const classes = useStyles();
  const history = useHistory();
  const [filterType, setFilterType] = useState("all");

  const filteredReleases = useMemo(() => {
    if (filterType === "all") return RELEASE_NOTES;
    return RELEASE_NOTES.map((rel) => ({
      ...rel,
      items: rel.items.filter((item) => item.type === filterType),
    })).filter((rel) => rel.items.length > 0);
  }, [filterType]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      scroll="paper"
      classes={{ paper: classes.paper }}
      aria-labelledby="changelog-dialog-title"
    >
      <DialogTitle disableTypography className={classes.dialogTitle}>
        <div className={classes.titleRow}>
          <span className={classes.titleBadgeIcon} aria-hidden>
            <HelpCircle size={20} strokeWidth={2} />
          </span>
          <div style={{ minWidth: 0 }}>
            <Box display="flex" alignItems="center" gridGap={8} flexWrap="wrap">
              <Typography id="changelog-dialog-title" variant="h6" style={{ fontWeight: 700, fontSize: 17 }}>
                Novidades e Correções por Versão
              </Typography>
              <Chip size="small" label={`v${LATEST_RELEASE_VERSION}`} className={classes.versionPill} />
            </Box>
            <Typography variant="caption" color="textSecondary">
              Acompanhe tudo o que foi acrescentado, corrigido e melhorado no PjZAP
            </Typography>
          </div>
        </div>
        <IconButton onClick={onClose} size="small" aria-label="Fechar novidades">
          <X size={18} />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <div className={classes.filterBar} role="group" aria-label="Filtrar alterações por tipo">
          {[
            { key: "all", label: "Tudo" },
            { key: "added", label: "Acrescentado" },
            { key: "fixed", label: "Corrigido" },
            { key: "improved", label: "Melhorado" },
          ].map((opt) => (
            <Chip
              key={opt.key}
              size="small"
              clickable
              color={filterType === opt.key ? "primary" : "default"}
              variant={filterType === opt.key ? "default" : "outlined"}
              label={opt.label}
              className={classes.filterChip}
              onClick={() => setFilterType(opt.key)}
            />
          ))}
        </div>

        {filteredReleases.map((release, idx) => {
          const isLatest = release.version === LATEST_RELEASE_VERSION && idx === 0;
          return (
            <section
              key={release.version}
              className={`${classes.releaseCard} ${isLatest ? classes.releaseCardLatest : ""}`}
            >
              <div className={classes.releaseHeader}>
                <div className={classes.releaseHeaderLeft}>
                  <span className={classes.releaseTitle}>Versão {release.version}</span>
                  {isLatest && (
                    <span className={classes.latestTag}>
                      <Sparkles size={11} />
                      Atual
                    </span>
                  )}
                </div>
                <span className={classes.dateText}>{release.date}</span>
              </div>

              <Typography variant="subtitle2" style={{ fontWeight: 600, marginBottom: 4 }}>
                {release.title}
              </Typography>
              <p className={classes.releaseSummary}>{release.summary}</p>

              <div className={classes.itemList}>
                {release.items.map((item, itemIdx) => {
                  const meta = TYPE_META[item.type] || TYPE_META.added;
                  const TypeIcon = meta.Icon;
                  return (
                    <div key={`${release.version}-${itemIdx}`} className={classes.itemRow}>
                      <span
                        className={classes.itemBadge}
                        style={{ color: meta.color, backgroundColor: meta.bg }}
                      >
                        <TypeIcon size={12} strokeWidth={2.2} />
                        {meta.label}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className={classes.itemTitle}>{item.title}</div>
                        <div className={classes.itemDesc}>{item.description}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </DialogContent>

      <DialogActions style={{ padding: "10px 20px", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <Button
          onClick={() => {
            onClose();
            history.push("/helps");
          }}
          color="primary"
          variant="outlined"
          startIcon={<BookOpen size={16} />}
        >
          Abrir Manual Completo
        </Button>
        <Button onClick={onClose} color="primary" variant="contained" disableElevation>
          Entendi
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ChangelogDialog;
