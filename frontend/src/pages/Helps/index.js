import React, { useState, useEffect, useCallback, useMemo } from "react";
import { makeStyles, Paper, Typography, Modal, TextField, InputAdornment, Box } from "@material-ui/core";
import SearchRounded from "@material-ui/icons/SearchRounded";
import MainContainer from "../../components/MainContainer";
import MainHeader from "../../components/MainHeader";
import MainHeaderButtonsWrapper from "../../components/MainHeaderButtonsWrapper";
import Title from "../../components/Title";
import HelpDocContent from "../../components/SystemHelpDocs/HelpDocContent";
import { SYSTEM_MANUAL_INTRO, SYSTEM_MANUAL_SECTIONS } from "./systemManualSections";
import { i18n } from "../../translate/i18n";
import useHelps from "../../hooks/useHelps";

const useStyles = makeStyles(theme => ({
  mainPaperContainer: {
    overflowY: 'auto',
    maxHeight: 'calc(100vh - 140px)',
    padding: theme.spacing(2),
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2.5),
  },
  manualCard: {
    padding: theme.spacing(2.5),
    borderRadius: 12,
    border: `1px solid ${theme.palette.type === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
  },
  manualHeaderRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    marginBottom: theme.spacing(2),
  },
  mainPaper: {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: theme.spacing(3),
    backgroundColor: 'transparent',
  },
  helpPaper: {
    position: 'relative',
    width: '100%',
    minHeight: '340px',
    padding: theme.spacing(2),
    boxShadow: theme.shadows[3],
    borderRadius: theme.spacing(1),
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    maxWidth: '340px',
  },
  paperHover: {
    transition: 'transform 0.3s, box-shadow 0.3s',
    '&:hover': {
      transform: 'scale(1.03)',
      boxShadow: `0 0 8px`,
      color: theme.palette.primary.main,
    },
  },
  videoThumbnail: {
    width: '100%',
    height: 'calc(100% - 56px)',
    objectFit: 'cover',
    borderRadius: `${theme.spacing(1)}px ${theme.spacing(1)}px 0 0`,
  },
  videoTitle: {
    marginTop: theme.spacing(1),
    flex: 1,
  },
  videoDescription: {
    maxHeight: '100px',
    overflow: 'hidden',
  },
  videoModal: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoModalContent: {
    outline: 'none',
    width: '90%',
    maxWidth: 1024,
    aspectRatio: '16/9',
    position: 'relative',
    backgroundColor: 'white',
    borderRadius: theme.spacing(1),
    overflow: 'hidden',
  },
}));

const Helps = () => {
  const classes = useStyles();
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const { list } = useHelps();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const filteredSections = useMemo(() => {
    const q = String(search || "").trim().toLowerCase();
    if (!q) return SYSTEM_MANUAL_SECTIONS;
    return SYSTEM_MANUAL_SECTIONS.filter((sec) => {
      const text = [sec.title, sec.body || "", sec.tip || "", ...(sec.bullets || [])]
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }, [search]);

  useEffect(() => {
    async function fetchData() {
      const helps = await list();
      setRecords(helps);
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openVideoModal = (video) => {
    setSelectedVideo(video);
  };

  const closeVideoModal = () => {
    setSelectedVideo(null);
  };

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

  const renderVideoModal = () => {
    return (
      <Modal
        open={Boolean(selectedVideo)}
        onClose={closeVideoModal}
        className={classes.videoModal}
      >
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
  };

  const renderHelps = () => {
    return (
      <Box className={classes.mainPaperContainer}>
        <Paper className={classes.manualCard} elevation={0}>
          <Box className={classes.manualHeaderRow}>
            <Box>
              <Typography variant="h6" style={{ fontWeight: 600 }}>
                Manual do Sistema — Como configurar e usar
              </Typography>
              <Typography variant="caption" color="textSecondary">
                Passo a passo atualizado com todos os parâmetros, agenda Google, Agentes IA e Resolvidos
              </Typography>
            </Box>
            <TextField
              size="small"
              variant="outlined"
              placeholder="Buscar tópico ou parâmetro..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
              style={{ minWidth: 260 }}
            />
          </Box>
          <HelpDocContent intro={SYSTEM_MANUAL_INTRO} sections={filteredSections} />
        </Paper>

        {records.length > 0 && (
          <Box>
            <Typography variant="subtitle1" style={{ fontWeight: 600, marginBottom: 12 }}>
              Vídeos tutoriais ({records.length})
            </Typography>
            <div className={classes.mainPaper}>
              {records.map((record, key) => (
                <Paper key={key} className={`${classes.helpPaper} ${classes.paperHover}`} onClick={() => openVideoModal(record.video)}>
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
    );
  };

  return (
    <MainContainer>
      <MainHeader>
        <Title>Manual e {i18n.t("helps.title")}</Title>
        <MainHeaderButtonsWrapper></MainHeaderButtonsWrapper>
      </MainHeader>
      {renderHelps()}
      {renderVideoModal()}
    </MainContainer>
  );
};

export default Helps;