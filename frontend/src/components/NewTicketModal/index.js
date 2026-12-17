import React, { useState, useEffect, useContext, useMemo } from "react";
import { useHistory } from "react-router-dom";

import { makeStyles } from "@material-ui/core/styles";
import Button from "@material-ui/core/Button";
import TextField from "@material-ui/core/TextField";
import Dialog from "@material-ui/core/Dialog";
import DialogActions from "@material-ui/core/DialogActions";
import DialogContent from "@material-ui/core/DialogContent";
import DialogTitle from "@material-ui/core/DialogTitle";
import Typography from "@material-ui/core/Typography";
import Autocomplete, { createFilterOptions } from "@material-ui/lab/Autocomplete";
import CircularProgress from "@material-ui/core/CircularProgress";
import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import ButtonWithSpinner from "../ButtonWithSpinner";
import ContactModal from "../ContactModal";
import toastError from "../../errors/toastError";
import { AuthContext } from "../../context/Auth/AuthContext";
import { Grid, ListItemText, MenuItem, Select } from "@material-ui/core";
import { toast } from "react-toastify";
import { Facebook, Instagram, WhatsApp } from "@material-ui/icons";
import ShowTicketOpen from "../ShowTicketOpenModal";
import useQueues from "../../hooks/useQueues";

const useStyles = makeStyles((theme) => ({
  online: {
    fontSize: 11,
    color: "#25d366"
  },
  offline: {
    fontSize: 11,
    color: "#e1306c"
  }
}));

const filter = createFilterOptions({
  trim: true,
});

const NewTicketModal = ({ modalOpen, onClose, initialContact }) => {
  const classes = useStyles();
  const [options, setOptions] = useState([]);
  const [channelFilter, setChannelFilter] = useState(null);

  const [loading, setLoading] = useState(false);
  const [searchParam, setSearchParam] = useState("");
  const [selectedContact, setSelectedContact] = useState(null);
  const [selectedQueue, setSelectedQueue] = useState("");
  const [selectedWhatsapp, setSelectedWhatsapp] = useState("");
  const [newContact, setNewContact] = useState({});
  const [whatsapps, setWhatsapps] = useState([]);
  const [queues, setQueues] = useState([]);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const { user } = useContext(AuthContext);
  const { companyId, whatsappId } = user;
  const { findAll: findAllQueues } = useQueues();

  const availableQueues = useMemo(() => {
    const fromApi = Array.isArray(queues) ? queues : [];
    const fromUser = Array.isArray(user?.queues) ? user.queues : [];
    if (fromApi.length === 0) return fromUser;
    if (user?.profile === "admin") return fromApi;
    const userQueueIds = new Set(fromUser.map((q) => Number(q.id)));
    if (userQueueIds.size === 0) return fromApi;
    return fromApi.filter((q) => userQueueIds.has(Number(q.id)));
  }, [queues, user]);

  const [openAlert, setOpenAlert] = useState(false);
  const [userTicketOpen, setUserTicketOpen] = useState("");
  const [queueTicketOpen, setQueueTicketOpen] = useState("");

  useEffect(() => {
    if (initialContact?.id !== undefined) {
      setOptions([initialContact]);
      setSelectedContact(initialContact);
    }
  }, [initialContact]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    setLoading(true);
    const delayDebounceFn = setTimeout(() => {
      const fetchData = async () => {
        try {
          const [queueList, whatsappRes] = await Promise.all([
            findAllQueues(),
            api.get(`/whatsapp`, { params: { companyId, session: 0 } }),
          ]);
          const qList = Array.isArray(queueList) ? queueList : [];
          const wList = Array.isArray(whatsappRes.data) ? whatsappRes.data : [];
          setQueues(qList);
          setWhatsapps(wList);

          // Prioriza conexão do usuário (se conectada), depois padrão conectada, depois qualquer conectada.
          const userWapp =
            whatsappId != null && whatsappId !== ""
              ? wList.find((w) => String(w.id) === String(whatsappId))
              : null;
          const preferred =
            (userWapp && userWapp.status === "CONNECTED" && userWapp) ||
            wList.find((w) => w.isDefault && w.status === "CONNECTED") ||
            wList.find((w) => w.status === "CONNECTED") ||
            userWapp ||
            wList[0];
          if (preferred) {
            setSelectedWhatsapp(String(preferred.id));
          }
        } catch (err) {
          toastError(err);
        } finally {
          setLoading(false);
        }
      };

      fetchData();
    }, 200);
    return () => clearTimeout(delayDebounceFn);
  }, [modalOpen, companyId, whatsappId, findAllQueues]);

  useEffect(() => {
    if (!modalOpen) return;
    if (availableQueues.length === 1) {
      setSelectedQueue(String(availableQueues[0].id));
    }
  }, [modalOpen, availableQueues]);

  useEffect(() => {
    if (!modalOpen || searchParam.trim().length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const delayDebounceFn = setTimeout(() => {
      const fetchContacts = async () => {
        try {
          const { data } = await api.get("contacts", {
            params: { searchParam: searchParam.trim() },
          });
          setOptions(Array.isArray(data?.contacts) ? data.contacts : []);
          setLoading(false);
        } catch (err) {
          setLoading(false);
          toastError(err);
        }
      };
      fetchContacts();
    }, 350);
    return () => clearTimeout(delayDebounceFn);
  }, [searchParam, modalOpen]);

  const IconChannel = (channel) => {
    switch (channel) {
      case "facebook":
        return <Facebook style={{ color: "#3b5998", verticalAlign: "middle" }} />;
      case "instagram":
        return <Instagram style={{ color: "#e1306c", verticalAlign: "middle" }} />;
      case "whatsapp":
        return <WhatsApp style={{ color: "#25d366", verticalAlign: "middle" }} />
      case "whatsapp_oficial":
        return <WhatsApp style={{ color: "#25d366", verticalAlign: "middle" }} />
      case "telegram":
        return <span style={{ color: "#0088cc", fontWeight: 600, fontSize: 12 }}>TG</span>
      default:
        return "error";
    }
  };

  const handleClose = () => {
    onClose();
    setSearchParam("");
    setOpenAlert(false);
    setUserTicketOpen("");
    setQueueTicketOpen("");
    setSelectedContact(null);
    setSelectedQueue("");
    setSelectedWhatsapp("");
  };

  const handleCloseAlert = () => {
    setOpenAlert(false);
    setLoading(false);
    setOpenAlert(false);
    setUserTicketOpen("");
    setQueueTicketOpen("");
  };

  const handleSaveTicket = async contactId => {
    if (!contactId) return;
    if (availableQueues.length > 0 && selectedQueue === "") {
      toast.error("Selecione uma fila");
      return;
    }

    setLoading(true);
    try {
      const queueId = selectedQueue !== "" ? Number(selectedQueue) : null;
      const whatsappId = selectedWhatsapp !== "" ? Number(selectedWhatsapp) : null;
      const { data: ticket } = await api.post("/tickets", {
        contactId: contactId,
        queueId,
        whatsappId,
        userId: user.id,
        status: "open",
      });

      onClose(ticket);
    } catch (err) {
      setLoading(false);
      
      // Se for erro 403 (Forbidden), o backend já retornou que outro usuário atende
      if (err.response?.status === 403) {
        const errorData = err.response.data;
        setOpenAlert(true);
        setUserTicketOpen(errorData.ticket?.user?.name || "Outro usuário");
        setQueueTicketOpen(errorData.ticket?.queue?.name || "Sem fila");
        return;
      }

      // Para erro 409, tentar parsear o ticket existente
      if (err.response?.status === 409) {
        try {
          const ticket = JSON.parse(err.response.data.error);
          if (ticket.userId !== user?.id && ticket.userId != null) {
            setOpenAlert(true);
            setUserTicketOpen(ticket?.user?.name || "Outro usuário");
            setQueueTicketOpen(ticket?.queue?.name || "Sem fila");
          } else {
            setOpenAlert(false);
            setUserTicketOpen("");
            setQueueTicketOpen("");
            onClose(ticket);
          }
        } catch {
          toastError(err);
        }
      } else {
        // Outros erros
        toastError(err);
      }
    }
    setLoading(false);
  };

  const openContactModalFromInput = (rawInput) => {
    const raw = String(rawInput || "").trim();
    const digits = raw.replace(/\D/g, "");
    const looksLikePhone =
      digits.length >= 6 && /^[\d\s()+-]+$/.test(raw);
    if (looksLikePhone) {
      setNewContact({ name: "", number: digits });
    } else {
      setNewContact({ name: raw });
    }
    setContactModalOpen(true);
  };

  const handleSelectOption = (e, newValue) => {
    if (!newValue) {
      setSelectedContact(null);
      return;
    }
    if (typeof newValue === "string") {
      const trimmed = newValue.trim();
      const digits = trimmed.replace(/\D/g, "");
      const matched = options.find(
        (opt) =>
          (digits.length >= 6 &&
            String(opt.number || "").replace(/\D/g, "").includes(digits)) ||
          String(opt.name || "").toLowerCase() === trimmed.toLowerCase()
      );
      if (matched) {
        setSelectedContact(matched);
      } else if (trimmed.length >= 2) {
        openContactModalFromInput(trimmed);
      }
      return;
    }
    if (newValue?.number) {
      setSelectedContact(newValue);
    } else if (newValue?.name) {
      openContactModalFromInput(newValue.name);
    }
  };

  const handleCloseContactModal = () => {
    setContactModalOpen(false);
  };

  const handleAddNewContactTicket = contact => {
    if (!contact) return;
    setOptions((prev) => {
      const exists = prev.some((c) => String(c.id) === String(contact.id));
      return exists ? prev : [contact, ...prev];
    });
    setSelectedContact(contact);
  };

  const createAddContactOption = (filterOptions, params) => {
    const filtered = filter(filterOptions, params);
    const input = String(params.inputValue || "").trim();
    if (input.length >= 2) {
      filtered.push({
        name: input,
      });
    }
    return filtered;
  };

  const renderOption = option => {
    if (option.number) {
      return <>
        {IconChannel(option.channel)}
        <Typography component="span" style={{ fontSize: 14, marginLeft: "10px", display: "inline-flex", alignItems: "center", lineHeight: "2" }}>
          {option.name} - {option.number}
        </Typography>
      </>
    } else {
      return `${i18n.t("newTicketModal.add")} ${option.name}`;
    }
  };

  const renderOptionLabel = option => {
    if (!option) return "";
    if (typeof option === "string") return option;
    if (option.number) {
      return `${option.name} - ${option.number}`;
    }
    return `${option.name || ""}`;
  };

  const renderContactAutocomplete = () => {
    if (!initialContact?.id) {
      return (
        <Grid xs={12} item>
          <Autocomplete
            fullWidth
            options={options}
            value={selectedContact}
            loading={loading}
            clearOnBlur={false}
            autoHighlight
            freeSolo
            clearOnEscape
            getOptionSelected={(option, value) =>
              Boolean(option?.id && value?.id && String(option.id) === String(value.id))
            }
            getOptionLabel={renderOptionLabel}
            renderOption={renderOption}
            filterOptions={createAddContactOption}
            onChange={(e, newValue) => {
              setChannelFilter(
                newValue && typeof newValue === "object" ? newValue.channel : "whatsapp"
              );
              handleSelectOption(e, newValue);
            }}
            renderInput={params => (
              <TextField
                {...params}
                label={i18n.t("newTicketModal.fieldLabel")}
                variant="outlined"
                autoFocus
                onChange={e => setSearchParam(e.target.value)}
                onKeyPress={e => {
                  if (loading || !selectedContact) return;
                  else if (e.key === "Enter") {
                    handleSaveTicket(selectedContact.id);
                  }
                }}
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <React.Fragment>
                      {loading ? (
                        <CircularProgress color="inherit" size={20} />
                      ) : null}
                      {params.InputProps.endAdornment}
                    </React.Fragment>
                  ),
                }}
              />
            )}
          />
        </Grid>
      )
    }
    return null;
  }

  return (
    <>

      <Dialog open={modalOpen} onClose={handleClose}>
        <DialogTitle id="form-dialog-title">
          {i18n.t("newTicketModal.title")}
        </DialogTitle>
        <DialogContent dividers>
          <Grid style={{ width: 300 }} container spacing={2}>
            {/* CONTATO */}
            {renderContactAutocomplete()}
            {/* FILA */}
            <Grid xs={12} item>
              <Select
                required
                fullWidth
                displayEmpty
                variant="outlined"
                value={selectedQueue}
                onChange={(e) => {
                  setSelectedQueue(e.target.value)
                }}
                MenuProps={{
                  anchorOrigin: {
                    vertical: "bottom",
                    horizontal: "left",
                  },
                  transformOrigin: {
                    vertical: "top",
                    horizontal: "left",
                  },
                  getContentAnchorEl: null,
                }}
                renderValue={() => {
                  if (selectedQueue === "") {
                    return "Selecione uma fila"
                  }
                  const queue = availableQueues.find(
                    (q) => String(q.id) === String(selectedQueue)
                  );
                  return queue?.name || "Selecione uma fila";
                }}
              >
                {availableQueues.length > 0 ? (
                  availableQueues.map((queue) => (
                    <MenuItem dense key={queue.id} value={String(queue.id)}>
                      <ListItemText primary={queue.name} />
                    </MenuItem>
                  ))
                ) : (
                  <MenuItem dense disabled value="">
                    <ListItemText primary="Nenhuma fila disponível" />
                  </MenuItem>
                )}
              </Select>
            </Grid>
            {/* CONEXAO */}
            <Grid xs={12} item>
              <Select
                required
                fullWidth
                displayEmpty
                variant="outlined"
                value={selectedWhatsapp}
                onChange={(e) => {
                  setSelectedWhatsapp(e.target.value)
                }}
                MenuProps={{
                  anchorOrigin: {
                    vertical: "bottom",
                    horizontal: "left",
                  },
                  transformOrigin: {
                    vertical: "top",
                    horizontal: "left",
                  },
                  getContentAnchorEl: null,
                }}
                renderValue={() => {
                  if (selectedWhatsapp === "") {
                    return "Selecione uma Conexão"
                  }
                  const whatsapp = whatsapps.find(
                    (w) => String(w.id) === String(selectedWhatsapp)
                  );
                  return whatsapp?.name || "Selecione uma Conexão";
                }}
              >
                {whatsapps?.length > 0 &&
                  whatsapps.map((whatsapp) => (
                    <MenuItem dense key={whatsapp.id} value={String(whatsapp.id)}>
                      <ListItemText
                        primary={
                          <>
                            {IconChannel(whatsapp.channel)}
                            <Typography component="span" style={{ fontSize: 14, marginLeft: "10px", display: "inline-flex", alignItems: "center", lineHeight: "2" }}>
                              {whatsapp.name} &nbsp; <p className={(whatsapp.status) === 'CONNECTED' ? classes.online : classes.offline} >({whatsapp.status})</p>
                            </Typography>
                          </>
                        }
                      />
                    </MenuItem>
                  ))}
              </Select>
              {(() => {
                const chosen = whatsapps.find(
                  (w) => String(w.id) === String(selectedWhatsapp)
                );
                if (chosen && chosen.status !== "CONNECTED") {
                  return (
                    <Typography
                      variant="caption"
                      style={{ color: "#ef4444", display: "block", marginTop: 6 }}
                    >
                      A conexão selecionada está {chosen.status}. Reconecte em Conexões ou escolha uma conexão ativa para enviar mensagens.
                    </Typography>
                  );
                }
                return null;
              })()}
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={handleClose}
            color="secondary"
            disabled={loading}
            variant="outlined"
          >
            {i18n.t("newTicketModal.buttons.cancel")}
          </Button>
          <ButtonWithSpinner
            variant="contained"
            type="button"
            disabled={!selectedContact && searchParam.trim().length < 2}
            onClick={() => {
              if (selectedContact?.id) {
                handleSaveTicket(selectedContact.id);
              } else {
                openContactModalFromInput(searchParam);
              }
            }}
            color="primary"
            loading={loading}
          >
            {i18n.t("newTicketModal.buttons.ok")}
          </ButtonWithSpinner>
        </DialogActions>
        {contactModalOpen && (
          <ContactModal
            open={contactModalOpen}
            initialValues={newContact}
            selectExistingOnDuplicate
            onClose={handleCloseContactModal}
            onSave={handleAddNewContactTicket}
          ></ContactModal>
        )}
        {openAlert && (
          <ShowTicketOpen
            isOpen={openAlert}
            handleClose={handleCloseAlert}
            user={userTicketOpen}
            queue={queueTicketOpen}
          />
        )}
      </Dialog >
    </>
  );
};
export default NewTicketModal;