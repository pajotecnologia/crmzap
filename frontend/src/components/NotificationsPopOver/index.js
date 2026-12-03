import React, { useState, useRef, useEffect, useContext, useCallback } from "react";
import { useTheme } from "@material-ui/core/styles";

import { useHistory } from "react-router-dom";
import { format, parseISO, isValid } from "date-fns";
// import { SocketContext } from "../../context/Socket/SocketContext";

import Popover from "@material-ui/core/Popover";
import IconButton from "@material-ui/core/IconButton";
import List from "@material-ui/core/List";
import ListItem from "@material-ui/core/ListItem";
import ListItemText from "@material-ui/core/ListItemText";
import ListItemAvatar from "@material-ui/core/ListItemAvatar";
import Avatar from "@material-ui/core/Avatar";
import Divider from "@material-ui/core/Divider";
import Typography from "@material-ui/core/Typography";
import Paper from "@material-ui/core/Paper";
import { makeStyles } from "@material-ui/core/styles";
import Badge from "@material-ui/core/Badge";
import NotificationsRounded from "@material-ui/icons/NotificationsRounded";
import EventRounded from "@mui/icons-material/EventRounded";
import { toast } from "react-toastify";

import TicketListItem from "../TicketListItemCustom";
import useTickets from "../../hooks/useTickets";
import alertSound from "../../assets/sound.mp3";
import chatNotifySound from "../../assets/chat_notify.mp3";
import { AuthContext } from "../../context/Auth/AuthContext";
import { i18n } from "../../translate/i18n";
import toastError from "../../errors/toastError";
import useCompanySettings from "../../hooks/useSettings/companySettings";
import Favicon from "react-favicon";
import defaultLogoFavicon from "../../assets/favicon.ico";
import { TicketsContext } from "../../context/Tickets/TicketsContext";
import { topbarSvgIconStyle, topbarActionButtonStyle } from "../../constants/topbarIcons";
import { resolveSocketCompanyId } from "../../services/socket";
import {
	playNotificationSound,
	registerNotificationSound,
} from "../../utils/playNotificationSound";

const useStyles = makeStyles(theme => ({
	tabContainer: {
		overflowY: "auto",
		maxHeight: 420,
		paddingTop: 4,
		paddingBottom: 4,
		...theme.scrollbarStyles,
	},
	popoverPaper: {
		width: "100%",
		maxWidth: 400,
		marginLeft: theme.spacing(2),
		marginRight: theme.spacing(1),
		overflow: "hidden",
		[theme.breakpoints.down("sm")]: {
			maxWidth: 340,
		},
	},
	scheduleListItem: {
		cursor: "pointer",
		alignItems: "flex-start",
		paddingTop: 10,
		paddingBottom: 10,
		paddingRight: 16,
		"&:hover": {
			backgroundColor: theme.palette.action.hover,
		},
	},
	scheduleAvatar: {
		backgroundColor: theme.palette.error.main,
		color: theme.palette.error.contrastText,
		width: 36,
		height: 36,
	},
	noShadow: {
		boxShadow: "none !important",
	},
	floatingStack: {
		position: "fixed",
		top: 40,
		right: 12,
		zIndex: theme.zIndex.snackbar + 1,
		display: "flex",
		flexDirection: "column",
		alignItems: "stretch",
		gap: theme.spacing(0.75),
		width: "100%",
		maxWidth: 400,
		pointerEvents: "none",
		[theme.breakpoints.down("sm")]: {
			maxWidth: 340,
			right: 8,
			top: "calc(env(safe-area-inset-top, 0px) + 8px)",
			width: "calc(100% - 16px)",
		},
	},
	floatingCard: {
		pointerEvents: "auto",
		borderRadius: 12,
		overflow: "hidden",
		boxShadow: theme.palette.type === "dark"
			? "0 10px 28px rgba(0,0,0,0.45)"
			: "0 10px 28px rgba(15,23,42,0.14)",
		border: theme.palette.type === "dark"
			? "1px solid rgba(255,255,255,0.08)"
			: "1px solid rgba(0,0,0,0.06)",
		backgroundColor: theme.palette.background.paper,
	},
}));

const formatScheduleWhen = (sendAt) => {
	if (!sendAt) return "";
	const d = typeof sendAt === "string" ? parseISO(sendAt) : new Date(sendAt);
	if (!isValid(d)) return "";
	return format(d, "dd/MM/yyyy HH:mm");
};

const scheduleContactLabel = (schedule) => {
	const body = String(schedule?.body || "");
	const m = body.match(/Reserva\s*[—–-]\s*([^(]+)/i);
	if (m?.[1]) return m[1].trim();
	return body.split("\n")[0]?.slice(0, 60) || i18n.t("notifications.scheduleAgentTitle");
};

const FLOATING_TOAST_MS = 12000;
const MAX_FLOATING_TOASTS = 3;

const DEFAULT_POPOVER_ORIGINS = {
	anchorOrigin: { vertical: "bottom", horizontal: "right" },
	transformOrigin: { vertical: "top", horizontal: "right" },
};

const isAllTicketEnabled = (u) =>
	u?.allTicket === "enable" || u?.allTicket === "enabled";

export const isAutomatedTicketNotification = (ticket) => {
	if (!ticket) return false;
	return Boolean(
		ticket.isBot === true ||
		ticket.useIntegration === true ||
		ticket.flowWebhook === true ||
		(ticket.integrationId != null && ticket.integrationId !== "") ||
		["chatbot", "lgpd", "nps"].includes(ticket.status)
	);
};

const NotificationsPopOver = ({
	volume = 1,
	hideTriggerButton = false,
	buttonClassName,
	onCountChange,
	renderTrigger,
	popoverOrigins = DEFAULT_POPOVER_ORIGINS,
} = {}) => {
	const classes = useStyles();
	const theme = useTheme();

	const history = useHistory();
	const { user, socket } = useContext(AuthContext);
	const userRef = useRef(user);
	userRef.current = user;
	const volumeRef = useRef(volume);
	volumeRef.current = volume;

	const ticketIdUrl = +history.location.pathname.split("/")[2];
	const ticketIdRef = useRef(ticketIdUrl);
	const anchorEl = useRef();
	const [isOpen, setIsOpen] = useState(false);
	const [notifications, setNotifications] = useState([]);
	const [scheduleAlerts, setScheduleAlerts] = useState([]);
	const [floatingToasts, setFloatingToasts] = useState([]);
	const floatingTimersRef = useRef({});
	const recentSoundMsgIdsRef = useRef(new Map());
	const { get: getSetting } = useCompanySettings();
	const getSettingRef = useRef(getSetting);
	getSettingRef.current = getSetting;
	const { setTabOpen } = useContext(TicketsContext);

	const [showTicketWithoutQueue, setShowTicketWithoutQueue] = useState(false);
	const [showNotificationPending, setShowNotificationPending] = useState(false);
	const [showGroupNotification, setShowGroupNotification] = useState(false);

	const [, setDesktopNotifications] = useState([]);

	const { tickets } = useTickets({
		withUnreadMessages: "true"
	});

	const historyRef = useRef(history);
	historyRef.current = history;

	const playTicketSound = useCallback((messageId) => {
		if (messageId != null) {
			const key = String(messageId);
			const now = Date.now();
			const lastAt = recentSoundMsgIdsRef.current.get(key);
			if (lastAt && now - lastAt < 5000) {
				return;
			}
			recentSoundMsgIdsRef.current.set(key, now);
			if (recentSoundMsgIdsRef.current.size > 100) {
				for (const [k, ts] of recentSoundMsgIdsRef.current.entries()) {
					if (now - ts >= 5000) recentSoundMsgIdsRef.current.delete(k);
				}
			}
		}
		playNotificationSound(alertSound, volumeRef.current);
	}, []);

	const playChatSound = useCallback(() => {
		playNotificationSound(chatNotifySound, volumeRef.current);
	}, []);

	const showBrowserNotification = useCallback((title, options, onClick) => {
		if (
			typeof window === "undefined" ||
			typeof window.Notification !== "function" ||
			window.Notification.permission !== "granted"
		) {
			return null;
		}
		try {
			const notification = new window.Notification(title, options);
			if (typeof onClick === "function") {
				notification.onclick = onClick;
			}
			return notification;
		} catch {
			// Chrome Android / WebViews podem lançar TypeError para new Notification()
			return null;
		}
	}, []);

	const badgeCount = notifications.length + scheduleAlerts.length;
	const unreadTicketsCount = notifications.length;
	const onCountChangeRef = useRef(onCountChange);
	onCountChangeRef.current = onCountChange;
	useEffect(() => {
		if (typeof onCountChangeRef.current === "function") {
			onCountChangeRef.current(unreadTicketsCount);
		}
	}, [unreadTicketsCount]);

	const dismissFloatingToast = useCallback((toastId) => {
		if (floatingTimersRef.current[toastId]) {
			clearTimeout(floatingTimersRef.current[toastId]);
			delete floatingTimersRef.current[toastId];
		}
		setFloatingToasts((prev) => prev.filter((item) => item.id !== toastId));
	}, []);

	const pushFloatingToast = useCallback((ticket) => {
		if (!ticket?.id) return;
		const toastId = `${ticket.id}-${Date.now()}`;

		setFloatingToasts((prev) => {
			const withoutSameTicket = prev.filter((item) => item.ticket.id !== ticket.id);
			return [{ id: toastId, ticket }, ...withoutSameTicket].slice(0, MAX_FLOATING_TOASTS);
		});

		if (floatingTimersRef.current[toastId]) {
			clearTimeout(floatingTimersRef.current[toastId]);
		}
		floatingTimersRef.current[toastId] = setTimeout(() => {
			dismissFloatingToast(toastId);
		}, FLOATING_TOAST_MS);
	}, [dismissFloatingToast]);

	useEffect(() => {
		return () => {
			Object.values(floatingTimersRef.current).forEach(clearTimeout);
			floatingTimersRef.current = {};
		};
	}, []);

	const dismissScheduleAlert = useCallback((scheduleId) => {
		setScheduleAlerts(prev => prev.filter(s => s.id !== scheduleId));
	}, []);

	const handleScheduleAlertClick = useCallback((schedule) => {
		dismissScheduleAlert(schedule.id);
		setIsOpen(false);
		historyRef.current.push("/schedules");
	}, [dismissScheduleAlert]);

	const pushScheduleAlert = useCallback((schedule) => {
		if (!schedule?.id) return;
		const whenLabel = formatScheduleWhen(schedule.sendAt);
		const contactLabel = scheduleContactLabel(schedule);
		const onSchedulesPage = historyRef.current.location.pathname === "/schedules";

		setScheduleAlerts(prev => {
			if (prev.some(s => s.id === schedule.id)) return prev;
			return [{ ...schedule, receivedAt: Date.now() }, ...prev];
		});

		toast.info(
			<div>
				<strong>{i18n.t("notifications.scheduleAgentToast")}</strong>
				<div style={{ fontSize: 13, marginTop: 4, opacity: 0.9 }}>
					{contactLabel}
					{whenLabel ? ` · ${whenLabel}` : ""}
				</div>
			</div>
		);

		if (!onSchedulesPage) {
			playTicketSound();
		}

		showBrowserNotification(
			i18n.t("notifications.scheduleAgentToast"),
			{
				body: whenLabel
					? `${contactLabel} — ${whenLabel}`
					: contactLabel,
				tag: `schedule-${schedule.id}`,
				renotify: true,
			},
			(e) => {
				e.preventDefault();
				window.focus();
				dismissScheduleAlert(schedule.id);
				historyRef.current.push("/schedules");
			}
		);
	}, [dismissScheduleAlert, playTicketSound, showBrowserNotification]);

	useEffect(() => {
		let cancelled = false;
		const fetchSettings = async () => {
			try {
				const setting = await getSettingRef.current(
					{
						"column": "showNotificationPending"
					}
				);
				if (cancelled) return;

				if (setting?.showNotificationPending === true) {
					setShowNotificationPending(true);
				}

				if (isAllTicketEnabled(user)) {
					setShowTicketWithoutQueue(true);
				} else {
					setShowTicketWithoutQueue(false);
				}
				if (user?.allowGroup === true) {
					setShowGroupNotification(true);
				} else {
					setShowGroupNotification(false);
				}
			} catch (err) {
				if (!cancelled) toastError(err);
			}
		}

		fetchSettings();
		return () => { cancelled = true; };
	}, [user?.allTicket, user?.allowGroup]);

	useEffect(() => {
		registerNotificationSound(alertSound);
		registerNotificationSound(chatNotifySound);

		if (typeof window === "undefined" || typeof window.Notification !== "function") {
			console.log("This browser doesn't support notifications");
		} else if (window.Notification.permission === "default") {
			try {
				window.Notification.requestPermission();
			} catch {
				// ignore
			}
		}
	}, []);

	useEffect(() => {
		if (tickets && tickets.length > 0) {
			setNotifications((prev) => (prev === tickets ? prev : tickets));
		} else if (tickets && tickets.length === 0) {
			setNotifications((prev) => (prev.length === 0 ? prev : []));
		}
	}, [tickets]);

	useEffect(() => {
		ticketIdRef.current = ticketIdUrl;
	}, [ticketIdUrl]);

	useEffect(() => {
		const companyId =
			resolveSocketCompanyId({
				user: { companyId: user?.companyId, id: user?.id },
			}) || user?.companyId;
		if (user?.id && companyId && socket && typeof socket.on === "function") {
			const onConnectNotificationsPopover = () => {
				socket.emit("joinNotification");
			}

			const onCompanyTicketNotificationsPopover = (data) => {
				if (data.action === "updateUnread" || data.action === "delete") {
					setNotifications(prevState => {
						const ticketIndex = prevState.findIndex(t => t.id === data.ticketId);
						if (ticketIndex !== -1) {
							return prevState.filter(t => t.id !== data.ticketId);
						}
						return prevState;
					});

					setDesktopNotifications(prevState => {
						const notfiticationIndex = prevState.findIndex(
							n => n.tag === String(data.ticketId)
						);
						if (notfiticationIndex !== -1) {
							prevState[notfiticationIndex].close();
							return prevState.filter((_, i) => i !== notfiticationIndex);
						}
						return prevState;
					});
				}
			};

			const onCompanyAppMessageNotificationsPopover = (data) => {
				if (!data?.message || !data?.ticket) return;
				if (data.action !== "create" || data.message.fromMe || data.message.read) return;

				const currentUser = userRef.current || {};
				const canSeeWithoutQueue =
					showTicketWithoutQueue === true || isAllTicketEnabled(currentUser);
				const ticketUserId = data.ticket?.userId;
				const matchesUser =
					!ticketUserId || Number(ticketUserId) === Number(currentUser?.id);
				const ticketQueueId = data.ticket?.queueId;
				const matchesQueue =
					(Array.isArray(currentUser?.queues) &&
						currentUser.queues.some(
							(queue) => Number(queue.id) === Number(ticketQueueId)
						)) ||
					(!ticketQueueId && canSeeWithoutQueue);

				const shouldNotNotificate =
					(Number(data.message.ticketId) === Number(ticketIdRef.current) &&
						document.visibilityState === "visible") ||
					(ticketUserId && Number(ticketUserId) !== Number(currentUser?.id)) ||
					(data.ticket.isGroup && data.ticket?.whatsapp?.groupAsTicket === "disabled" && showGroupNotification === false);

				const automated = isAutomatedTicketNotification(data.ticket);
				const unassignedNewArrival =
					!ticketUserId &&
					!ticketQueueId &&
					["pending", "open", "chatbot", "lgpd", "nps"].includes(data.ticket?.status);

				const shouldNotifyVisually =
					matchesUser &&
					matchesQueue &&
					(!["pending", "lgpd", "nps", "group"].includes(data.ticket?.status) ||
						(data.ticket?.status === "pending" && showNotificationPending === true) ||
						(data.ticket?.status === "group" && data.ticket?.whatsapp?.groupAsTicket === "enabled" && showGroupNotification === true));

				const shouldNotifyBySound =
					!shouldNotNotificate &&
					!(data.ticket.isGroup && !showGroupNotification) &&
					matchesUser &&
					(shouldNotifyVisually ||
						automated ||
						unassignedNewArrival ||
						(matchesQueue && data.ticket?.status === "pending"));

				if (shouldNotifyVisually) {
					const shouldBlurMessages = data.ticket.status === "pending" && currentUser.allowSeeMessagesInPendingTickets === "disabled";

					const ticketToAdd = shouldBlurMessages
						? {
							...data.ticket,
							lastMessage: i18n.t("notifications.messageHidden")
						}
						: data.ticket;

					setNotifications(prevState => {
						const ticketIndex = prevState.findIndex(t => t.id === ticketToAdd.id);
						if (ticketIndex !== -1) {
							const next = [...prevState];
							next[ticketIndex] = ticketToAdd;
							return next;
						}
						return [ticketToAdd, ...prevState];
					});

					if (shouldNotNotificate === true) return;

					const messageBody = shouldBlurMessages
						? i18n.t("notifications.messageHidden")
						: data.message.body;

					handleNotifications({
						...data,
						message: {
							...data.message,
							body: messageBody
						}
					});
				} else if (shouldNotifyBySound) {
					playTicketSound(data.message.id);
				}
			};

			const onCompanyChatNotification = (data) => {
				if (data?.action !== "new-message" || !data?.newMessage) return;
				const currentUser = userRef.current || {};
				const isSender =
					Number(data.newMessage.senderId) === Number(currentUser.id);
				const isParticipant = Array.isArray(data.chat?.users)
					? data.chat.users.some(
						(chatUser) => Number(chatUser.userId) === Number(currentUser.id)
					)
					: false;
				if (isSender || !isParticipant) return;

				const currentPath = historyRef.current?.location?.pathname || "";
				const viewingThisChat =
					document.visibilityState === "visible" &&
					(currentPath === `/chats/${data.newMessage.chatId}` ||
						(data.chat?.uuid && currentPath === `/chats/${data.chat.uuid}`));
				if (viewingThisChat) return;

				playChatSound();

				const senderName = data.newMessage?.sender?.name || "";
				const msgText = data.newMessage?.message || "";
				showBrowserNotification(
					`Chat interno nº ${data.newMessage.chatId}`,
					{
						body: `${senderName ? `${senderName}: ` : ""}${msgText} - ${format(new Date(), "HH:mm")}`,
						icon: data.newMessage?.sender?.profileImage,
						tag: `chat-${data.newMessage.chatId}`,
						renotify: true,
					},
					(e) => {
						e.preventDefault();
						window.focus();
						historyRef.current.push(`/chats/${data.chat?.uuid || data.newMessage.chatId}`);
					}
				);
			};

			const onCompanyScheduleAgentNotification = (data) => {
				if (data.action === "create" && data.fromAgent === true && data.schedule) {
					pushScheduleAlert(data.schedule);
				}
			};

			socket.on("connect", onConnectNotificationsPopover);
			socket.on(`company-${companyId}-ticket`, onCompanyTicketNotificationsPopover);
			socket.on(`company-${companyId}-appMessage`, onCompanyAppMessageNotificationsPopover);
			socket.on(`company-${companyId}-chat`, onCompanyChatNotification);
			socket.on(`company${companyId}-schedule`, onCompanyScheduleAgentNotification);

			return () => {
				if (typeof socket.off === "function") {
					socket.off("connect", onConnectNotificationsPopover);
					socket.off(`company-${companyId}-ticket`, onCompanyTicketNotificationsPopover);
					socket.off(`company-${companyId}-appMessage`, onCompanyAppMessageNotificationsPopover);
					socket.off(`company-${companyId}-chat`, onCompanyChatNotification);
					socket.off(`company${companyId}-schedule`, onCompanyScheduleAgentNotification);
				}
			};
		}
		return undefined;
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [user?.id, user?.companyId, showTicketWithoutQueue, socket, showNotificationPending, showGroupNotification, pushScheduleAlert, playChatSound, showBrowserNotification]);

	const handleNotifications = data => {
		const { message, contact: rawContact, ticket } = data || {};
		const contact = rawContact || ticket?.contact || {};
		const messageBody = message?.body ?? ticket?.lastMessage ?? "";

		pushFloatingToast({
			...ticket,
			lastMessage: messageBody,
			contact,
		});

		// Toca o som antes de criar Notification nativa para não ser bloqueado caso
		// window.Notification não exista ou falhe (ex.: HTTP, WebView ou Chrome Android).
		playTicketSound(message?.id);

		const options = {
			body: `${messageBody} - ${format(new Date(), "HH:mm")}`,
			icon: contact?.urlPicture || contact?.profilePicUrl,
			tag: ticket?.id,
			renotify: true,
		};
		const notification = showBrowserNotification(
			`${i18n.t("tickets.notification.message")} ${contact?.name || ""}`.trim(),
			options,
			e => {
				e.preventDefault();
				window.focus();
				setTabOpen(ticket.status);
				historyRef.current.push(`/tickets/${ticket.uuid}`);
			}
		);

		if (notification) {
			setDesktopNotifications(prevState => {
				const notfiticationIndex = prevState.findIndex(
					n => n.tag === notification.tag
				);
				if (notfiticationIndex !== -1) {
					const next = [...prevState];
					next[notfiticationIndex] = notification;
					return next;
				}
				return [notification, ...prevState];
			});
		}
	};

	const handleClick = () => {
		setIsOpen(prevState => !prevState);
	};

	const handleClickAway = () => {
		setIsOpen(false);
	};

	const NotificationTicket = ({ children }) => {
		return <div onClick={handleClickAway}>{children}</div>;
	};

	const browserNotification = () => {
		const numbers = "⓿➊➋➌➍➎➏➐➑➒➓⓫⓬⓭⓮⓯⓰⓱⓲⓳⓴";
		const currentAppName = theme.appName || localStorage.getItem("appName") || "PjzZAp";
		if (badgeCount > 0) {
			if (badgeCount < 21) {
				document.title = numbers.substring(badgeCount, badgeCount + 1) + " - " + currentAppName;
			} else {
				document.title = "(" + badgeCount + ")" + currentAppName;
			}
		} else {
			document.title = currentAppName;
		}
		return (
			<>
				<Favicon
					animated={true}
					url={(theme?.appLogoFavicon) ? theme.appLogoFavicon : defaultLogoFavicon}
					alertCount={badgeCount}
					iconSize={195}
				/>
			</>
		);
	};

	const hasAnyNotification = badgeCount > 0;

	return (
		<>
			{browserNotification()}

			{floatingToasts.length > 0 ? (
				<div className={classes.floatingStack}>
					{floatingToasts.map(({ id, ticket }) => (
						<Paper
							key={id}
							elevation={0}
							className={classes.floatingCard}
						>
							<TicketListItem ticket={ticket} setTabOpen={setTabOpen} compact />
						</Paper>
					))}
				</div>
			) : null}

			{!hideTriggerButton ? (
				<>
					{typeof renderTrigger === "function" ? (
						renderTrigger({ onClick: handleClick, ref: anchorEl, badgeCount })
					) : (
						<IconButton
							onClick={handleClick}
							ref={anchorEl}
							aria-label="Open Notifications"
							color="inherit"
							className={buttonClassName}
							style={topbarActionButtonStyle}
						>
							<Badge overlap="rectangular" badgeContent={badgeCount} color="error">
								<NotificationsRounded style={topbarSvgIconStyle("#fff")} />
							</Badge>
						</IconButton>
					)}
					<Popover
						disableScrollLock
						open={isOpen}
						anchorEl={anchorEl.current}
						anchorOrigin={popoverOrigins.anchorOrigin}
						transformOrigin={popoverOrigins.transformOrigin}
						classes={{ paper: classes.popoverPaper }}
						onClose={handleClickAway}
					>
						<List dense className={classes.tabContainer}>
							{scheduleAlerts.map((schedule) => {
								const whenLabel = formatScheduleWhen(schedule.sendAt);
								return (
									<ListItem
										key={`schedule-${schedule.id}`}
										className={classes.scheduleListItem}
										onClick={() => handleScheduleAlertClick(schedule)}
									>
										<ListItemAvatar>
											<Avatar className={classes.scheduleAvatar}>
												<EventRounded style={{ fontSize: 18 }} />
											</Avatar>
										</ListItemAvatar>
										<ListItemText
											primary={
												<Typography variant="body2" style={{ fontWeight: 600 }}>
													{i18n.t("notifications.scheduleAgentTitle")}
												</Typography>
											}
											secondary={
												<>
													<Typography component="span" variant="body2" color="textPrimary">
														{scheduleContactLabel(schedule)}
													</Typography>
													{whenLabel && (
														<Typography component="span" variant="caption" display="block" color="textSecondary">
															{i18n.t("notifications.scheduleAgentWhen", { date: whenLabel })}
														</Typography>
													)}
												</>
											}
										/>
									</ListItem>
								);
							})}
							{scheduleAlerts.length > 0 && notifications.length > 0 && <Divider />}
							{!hasAnyNotification ? (
								<ListItem>
									<ListItemText>{i18n.t("notifications.noTickets")}</ListItemText>
								</ListItem>
							) : (
								notifications.map(ticket => (
									<NotificationTicket key={ticket.id}>
										<TicketListItem ticket={ticket} setTabOpen={setTabOpen} compact />
									</NotificationTicket>
								))
							)}
						</List>
					</Popover>
				</>
			) : null}
		</>
	);
};

export default NotificationsPopOver;
