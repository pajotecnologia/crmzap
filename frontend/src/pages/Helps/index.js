import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  makeStyles,
  Paper,
  Typography,
  Modal,
  TextField,
  InputAdornment,
  Box,
  Chip,
  Button,
  Collapse,
  Divider,
} from "@material-ui/core";
import SearchRounded from "@material-ui/icons/SearchRounded";
import ExpandMoreRounded from "@material-ui/icons/ExpandMoreRounded";
import ExpandLessRounded from "@material-ui/icons/ExpandLessRounded";
import CheckCircleOutlineRounded from "@material-ui/icons/CheckCircleOutlineRounded";
import MenuBookRounded from "@material-ui/icons/MenuBookRounded";
import MainContainer from "../../components/MainContainer";
import MainHeader from "../../components/MainHeader";
import MainHeaderButtonsWrapper from "../../components/MainHeaderButtonsWrapper";
import Title from "../../components/Title";
import {
  SYSTEM_MANUAL_INTRO,
  SYSTEM_MANUAL_CATEGORIES,
  SYSTEM_MANUAL_SECTIONS,
} from "./systemManualSections";
import { i18n } from "../../translate/i18n";
import useHelps from "../../hooks/useHelps";

const useStyles = makeStyles((theme) => {
  const isDark = theme.palette.type === "dark";
  return {
    mainPaperContainer: {
      overflowY: "auto",
      maxHeight: "calc(100vh - 140px)",
      padding: theme.spacing(2),
      display: "flex",
      flexDirection: "column",
      gap: theme.spacing(2.5),
    },
    manualCard: {
      padding: theme.spacing(2.5),
      borderRadius: 12,
      border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
    },
    manualHeaderRow: {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing(1.5),
      marginBottom: theme.spacing(1.5),
    },
    introBanner: {
      fontSize: 13.5,
      lineHeight: 1.55,
      color: theme.palette.text.secondary,
      padding: theme.spacing(1.5, 1.75),
      borderRadius: 10,
      background: isDark ? "rgba(255,255,255,0.04)" : "rgba(37,99,235,0.05)",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(37,99,235,0.12)"}`,
      marginBottom: theme.spacing(2),
    },
    categoryBar: {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing(1),
      marginBottom: theme.spacing(2),
    },
    chipGroup: {
      display: "flex",
      flexWrap: "wrap",
      gap: theme.spacing(0.75),
    },
    quickIndexBox: {
      padding: theme.spacing(1.5, 1.75),
      borderRadius: 10,
      background: isDark ? "rgba(255,255,255,0.02)" : "#F8FAFC",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0"}`,
      marginBottom: theme.spacing(2.25),
    },
    quickChips: {
      display: "flex",
      flexWrap: "wrap",
      gap: theme.spacing(0.75),
      marginTop: theme.spacing(1),
    },
    guideCard: {
      borderRadius: 12,
      border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "#E2E8F0"}`,
      background: isDark ? "rgba(255,255,255,0.02)" : "#FFFFFF",
      marginBottom: theme.spacing(1.5),
      overflow: "hidden",
      transition: "border-color 0.15s ease",
    },
    guideHeader: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing(1.5),
      padding: theme.spacing(1.6, 2),
      cursor: "pointer",
      userSelect: "none",
      "&:hover": {
        background: isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.02)",
      },
    },
    guideTitle: {
      fontWeight: 600,
      fontSize: 15,
      color: theme.palette.text.primary,
    },
    guideSummary: {
      fontSize: 12.8,
      color: theme.palette.text.secondary,
      marginTop: 2,
    },
    guideBody: {
      padding: theme.spacing(0, 2.25, 2.25),
    },
    subHeading: {
      fontSize: 12.5,
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "0.03em",
      color: theme.palette.primary.main,
      marginTop: theme.spacing(1.75),
      marginBottom: theme.spacing(0.75),
    },
    prereqList: {
      margin: 0,
      paddingLeft: 18,
      fontSize: 13,
      lineHeight: 1.55,
      color: theme.palette.text.secondary,
    },
    stepRow: {
      display: "flex",
      alignItems: "flex-start",
      gap: theme.spacing(1.25),
      padding: theme.spacing(0.9, 1.1),
      borderRadius: 8,
      marginBottom: theme.spacing(0.75),
      background: isDark ? "rgba(255,255,255,0.03)" : "#F8FAFC",
    },
    stepBadge: {
      minWidth: 24,
      height: 24,
      borderRadius: "50%",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 12,
      fontWeight: 700,
      backgroundColor: theme.palette.primary.main,
      color: "#FFFFFF",
      flexShrink: 0,
      marginTop: 1,
    },
    stepText: {
      fontSize: 13.3,
      lineHeight: 1.55,
      color: theme.palette.text.primary,
    },
    paramBox: {
      padding: theme.spacing(1, 1.25),
      borderRadius: 8,
      marginBottom: theme.spacing(0.75),
      border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0"}`,
    },
    paramName: {
      fontSize: 13,
      fontWeight: 600,
      color: theme.palette.text.primary,
    },
    paramDesc: {
      fontSize: 12.8,
      lineHeight: 1.5,
      color: theme.palette.text.secondary,
      marginTop: 2,
    },
    tipBox: {
      fontSize: 12.8,
      padding: theme.spacing(1.1, 1.4),
      borderRadius: 8,
      marginTop: theme.spacing(1.5),
      background: isDark ? "rgba(52,199,89,0.12)" : "rgba(52,199,89,0.1)",
      color: isDark ? "#6ee7a0" : "#1f7a34",
      lineHeight: 1.5,
      display: "flex",
      alignItems: "flex-start",
      gap: 8,
    },
    mainPaper: {
      width: "100%",
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
      gap: theme.spacing(3),
      backgroundColor: "transparent",
    },
    helpPaper: {
      position: "relative",
      width: "100%",
      minHeight: "340px",
      padding: theme.spacing(2),
      boxShadow: theme.shadows[3],
      borderRadius: theme.spacing(1),
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      maxWidth: "340px",
    },
    paperHover: {
      transition: "transform 0.3s, box-shadow 0.3s",
      "&:hover": {
        transform: "scale(1.03)",
        boxShadow: `0 0 8px`,
        color: theme.palette.primary.main,
      },
    },
    videoThumbnail: {
      width: "100%",
      height: "calc(100% - 56px)",
      objectFit: "cover",
      borderRadius: `${theme.spacing(1)}px ${theme.spacing(1)}px 0 0`,
    },
    videoTitle: {
      marginTop: theme.spacing(1),
      flex: 1,
    },
    videoDescription: {
      maxHeight: "100px",
      overflow: "hidden",
    },
    videoModal: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    videoModalContent: {
      outline: "none",
      width: "90%",
      maxWidth: 1024,
      aspectRatio: "16/9",
      position: "relative",
      backgroundColor: "white",
      borderRadius: theme.spacing(1),
      overflow: "hidden",
    },
  };
});

const Helps = () => {
  const classes = useStyles();
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [expandedIds, setExpandedIds] = useState(() => {
    const initial = {};
    SYSTEM_MANUAL_SECTIONS.forEach((sec) => {
      initial[sec.id] = true;
    });
    return initial;
  });
  const { list } = useHelps();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const filteredSections = useMemo(() => {
    const q = String(search || "").trim().toLowerCase();
    return SYSTEM_MANUAL_SECTIONS.filter((sec) => {
      if (selectedCategory !== "all" && sec.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const paramText = (sec.parameters || [])
        .map((p) => `${p.name} ${p.desc}`)
        .join(" ");
      const text = [
        sec.title,
        sec.quickLabel || "",
        sec.summary || "",
        sec.tip || "",
        ...(sec.prerequisites || []),
        ...(sec.steps || []),
        paramText,
      ]
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }, [search, selectedCategory]);

  const toggleSection = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllExpanded = (open) => {
    const next = {};
    SYSTEM_MANUAL_SECTIONS.forEach((sec) => {
      next[sec.id] = open;
    });
    setExpandedIds(next);
  };

  const handleQuickJump = (sec) => {
    setSelectedCategory("all");
    setSearch("");
    setExpandedIds((prev) => ({ ...prev, [sec.id]: true }));
    setTimeout(() => {
      const el = document.getElementById(`manual-guide-${sec.id}`);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  useEffect(() => {
    async function fetchData() {
      const helps = await list();
      setRecords(helps);
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openVideoModal = (video) => setSelectedVideo(video);
  const closeVideoModal = () => setSelectedVideo(null);

  const handleModalClose = useCallback((event) => {
    if (event.key === "Escape") {
      closeVideoModal();
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleModalClose);
    return () => {
      document.removeEventListener("keydown", handleModalClose);
    };
  }, [handleModalClose]);

  const renderVideoModal = () => (
    <Modal open={Boolean(selectedVideo)} onClose={closeVideoModal} className={classes.videoModal}>
      <div className={classes.videoModalContent}>
        {selectedVideo && (
          <iframe
            style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}
            src={`https://www.youtube.com/embed/${selectedVideo}`}
            title="YouTube video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    </Modal>
  );

  return (
    <MainContainer>
      <MainHeader>
        <Title>Manual Completo e {i18n.t("helps.title")}</Title>
        <MainHeaderButtonsWrapper></MainHeaderButtonsWrapper>
      </MainHeader>

      <Box className={classes.mainPaperContainer}>
        <Paper className={classes.manualCard} elevation={0}>
          <Box className={classes.manualHeaderRow}>
            <Box display="flex" alignItems="center" gridGap={10}>
              <MenuBookRounded color="primary" />
              <Box>
                <Typography variant="h6" style={{ fontWeight: 700 }}>
                  Manual Completo do Sistema — Passo a Passo ("Como Fazer")
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Fluxo completo de configuração para FlowBuilder, Agentes IA, WhatsApp, Filas, Campanhas, Google Agenda e CRM
                </Typography>
              </Box>
            </Box>
            <TextField
              size="small"
              variant="outlined"
              placeholder="Buscar módulo, fluxo ou parâmetro..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
              style={{ minWidth: 280 }}
            />
          </Box>

          <Box className={classes.introBanner}>{SYSTEM_MANUAL_INTRO}</Box>

          <Box className={classes.categoryBar}>
            <Box className={classes.chipGroup}>
              {SYSTEM_MANUAL_CATEGORIES.map((cat) => (
                <Chip
                  key={cat.id}
                  label={cat.label}
                  clickable
                  size="small"
                  color={selectedCategory === cat.id ? "primary" : "default"}
                  variant={selectedCategory === cat.id ? "default" : "outlined"}
                  onClick={() => setSelectedCategory(cat.id)}
                />
              ))}
            </Box>
            <Box display="flex" gridGap={8}>
              <Button size="small" variant="outlined" onClick={() => setAllExpanded(true)}>
                Expandir todos
              </Button>
              <Button size="small" variant="outlined" onClick={() => setAllExpanded(false)}>
                Recolher todos
              </Button>
            </Box>
          </Box>

          <Box className={classes.quickIndexBox}>
            <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
              Quero configurar... (clique para ir direto ao passo a passo)
            </Typography>
            <Box className={classes.quickChips}>
              {SYSTEM_MANUAL_SECTIONS.map((sec) => (
                <Chip
                  key={`quick-${sec.id}`}
                  size="small"
                  clickable
                  variant="outlined"
                  label={sec.quickLabel || sec.title}
                  onClick={() => handleQuickJump(sec)}
                />
              ))}
            </Box>
          </Box>

          {filteredSections.length === 0 ? (
            <Typography variant="body2" color="textSecondary" style={{ padding: "16px 4px" }}>
              Nenhum tópico encontrado para "{search}". Limpe a busca ou selecione a categoria "Tudo".
            </Typography>
          ) : (
            filteredSections.map((sec) => {
              const isOpen = Boolean(search.trim()) || Boolean(expandedIds[sec.id]);
              return (
                <Paper
                  key={sec.id}
                  id={`manual-guide-${sec.id}`}
                  className={classes.guideCard}
                  elevation={0}
                >
                  <Box className={classes.guideHeader} onClick={() => toggleSection(sec.id)}>
                    <Box>
                      <Typography className={classes.guideTitle}>{sec.title}</Typography>
                      {sec.summary && (
                        <Typography className={classes.guideSummary}>{sec.summary}</Typography>
                      )}
                    </Box>
                    {isOpen ? <ExpandLessRounded /> : <ExpandMoreRounded />}
                  </Box>

                  <Collapse in={isOpen} timeout="auto" unmountOnExit>
                    <Divider />
                    <Box className={classes.guideBody}>
                      {Array.isArray(sec.prerequisites) && sec.prerequisites.length > 0 && (
                        <>
                          <Typography className={classes.subHeading}>
                            O que precisa estar habilitado antes
                          </Typography>
                          <ul className={classes.prereqList}>
                            {sec.prerequisites.map((pre) => (
                              <li key={pre}>{pre}</li>
                            ))}
                          </ul>
                        </>
                      )}

                      {Array.isArray(sec.steps) && sec.steps.length > 0 && (
                        <>
                          <Typography className={classes.subHeading}>
                            Passo a passo
                          </Typography>
                          {sec.steps.map((step, idx) => (
                            <Box key={`${sec.id}-step-${idx}`} className={classes.stepRow}>
                              <span className={classes.stepBadge}>{idx + 1}</span>
                              <Typography className={classes.stepText}>{step}</Typography>
                            </Box>
                          ))}
                        </>
                      )}

                      {Array.isArray(sec.parameters) && sec.parameters.length > 0 && (
                        <>
                          <Typography className={classes.subHeading}>
                            Parâmetros e opções explicados
                          </Typography>
                          {sec.parameters.map((param) => (
                            <Box key={`${sec.id}-${param.name}`} className={classes.paramBox}>
                              <Typography className={classes.paramName}>{param.name}</Typography>
                              <Typography className={classes.paramDesc}>{param.desc}</Typography>
                            </Box>
                          ))}
                        </>
                      )}

                      {sec.tip && (
                        <Box className={classes.tipBox}>
                          <CheckCircleOutlineRounded fontSize="small" style={{ marginTop: 1 }} />
                          <span>
                            <strong>Dica prática:</strong> {sec.tip}
                          </span>
                        </Box>
                      )}
                    </Box>
                  </Collapse>
                </Paper>
              );
            })
          )}
        </Paper>

        {records.length > 0 && (
          <Box>
            <Typography variant="subtitle1" style={{ fontWeight: 600, marginBottom: 12 }}>
              Vídeos tutoriais ({records.length})
            </Typography>
            <div className={classes.mainPaper}>
              {records.map((record, key) => (
                <Paper
                  key={key}
                  className={`${classes.helpPaper} ${classes.paperHover}`}
                  onClick={() => openVideoModal(record.video)}
                >
                  <img
                    src={`https://img.youtube.com/vi/${record.video}/mqdefault.jpg`}
                    alt="Thumbnail"
                    className={classes.videoThumbnail}
                  />
                  <Typography variant="button" className={classes.videoTitle}>
                    {record.title}
                  </Typography>
                  <Typography variant="caption" className={classes.videoDescription}>
                    {record.description}
                  </Typography>
                </Paper>
              ))}
            </div>
          </Box>
        )}
      </Box>

      {renderVideoModal()}
    </MainContainer>
  );
};

export default Helps;
