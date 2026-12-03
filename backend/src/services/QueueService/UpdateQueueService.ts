import { Op } from "sequelize";
import * as Yup from "yup";
import AppError from "../../errors/AppError";
import Chatbot from "../../models/Chatbot";
import Queue from "../../models/Queue";
import ShowQueueService from "./ShowQueueService";
import User from "../../models/User";
import { normalizeQueueFollowUpFields } from "../../helpers/queueFollowUpConfig";

interface QueueData {
  name?: string;
  color?: string;
  greetingMessage?: string;
  outOfHoursMessage?: string;
  schedules?: any[];
  chatbots?: Chatbot[];
  orderQueue?: number;
  ativarRoteador?: boolean;
  tempoRoteador: number;
  integrationId?: number | null;
  fileListId?: number | null;
  closeTicket?: boolean;
  typeRandomMode?: string;
  randomizeImmediate?: boolean;
  tipoIntegracao?: string;
  sendQueueEntryMessage?: boolean;
  queueEntryMessage?: string;
  followUpEnabled?: boolean;
  followUpPromptId?: number | null;
  followUpTriggerMode?: string;
  followUpDelayHours?: number;
  followUpMaxAttempts?: number;
  followUpInstructions?: string | null;
}

const UpdateQueueService = async (
  queueId: number | string,
  queueData: QueueData,
  companyId: number,
  requestUserId?: number
): Promise<Queue> => {
  const { color, name, chatbots } = queueData;

  const queueSchema = Yup.object().shape({
    name: Yup.string()
      .min(2, "ERR_QUEUE_INVALID_NAME")
      .test(
        "Check-unique-name",
        "ERR_QUEUE_NAME_ALREADY_EXISTS",
        async value => {
          if (value) {
            const queueWithSameName = await Queue.findOne({
              where: { name: value, id: { [Op.ne]: queueId }, companyId }
            });

            return !queueWithSameName;
          }
          return true;
        }
      ),
    color: Yup.string()
      .required("ERR_QUEUE_INVALID_COLOR")
      .test("Check-color", "ERR_QUEUE_INVALID_COLOR", async value => {
        if (value) {
          const colorTestRegex = /^#[0-9a-f]{3,6}$/i;
          return colorTestRegex.test(value);
        }
        return true;
      })
      .test(
        "Check-color-exists",
        "ERR_QUEUE_COLOR_ALREADY_EXISTS",
        async value => {
          if (value) {
            const queueWithSameColor = await Queue.findOne({
              where: { color: value, id: { [Op.ne]: queueId }, companyId }
            });
            return !queueWithSameColor;
          }
          return true;
        }
      )
  });

  try {
    await queueSchema.validate({ color, name });
  } catch (err: any) {
    throw new AppError(err.message);
  }

  const queue = await ShowQueueService(queueId, companyId);

  let requestUser: User | null = null;
  if (requestUserId) {
    requestUser = await User.findByPk(requestUserId);
  }

  if (!requestUser?.super && queue.companyId !== companyId) {
    throw new AppError("Não é permitido alterar registros de outra empresa");
  }

  if (Array.isArray(chatbots)) {
    await Promise.all(
      chatbots.map(async bot => {
        await Chatbot.upsert({ ...bot, queueId: queue.id });
      })
    );

    await Promise.all(
      queue.chatbots.map(async oldBot => {
        const stillExists = chatbots.findIndex(bot => bot.id === oldBot.id);

        if (stillExists === -1) {
          await Chatbot.destroy({ where: { id: oldBot.id } });
        }
      })
    );
  }
  const { chatbots: _omit, ...scalarUpdate } = queueData;
  const hasFollowUpUpdate =
    scalarUpdate.followUpEnabled !== undefined ||
    scalarUpdate.followUpPromptId !== undefined ||
    scalarUpdate.followUpTriggerMode !== undefined ||
    scalarUpdate.followUpDelayHours !== undefined ||
    scalarUpdate.followUpMaxAttempts !== undefined ||
    scalarUpdate.followUpInstructions !== undefined;
  const mergedFollowUp = hasFollowUpUpdate
    ? normalizeQueueFollowUpFields({
        followUpEnabled:
          scalarUpdate.followUpEnabled !== undefined
            ? scalarUpdate.followUpEnabled
            : queue.followUpEnabled,
        followUpPromptId:
          scalarUpdate.followUpPromptId !== undefined
            ? scalarUpdate.followUpPromptId
            : queue.followUpPromptId,
        followUpTriggerMode:
          scalarUpdate.followUpTriggerMode !== undefined
            ? scalarUpdate.followUpTriggerMode
            : queue.followUpTriggerMode,
        followUpDelayHours:
          scalarUpdate.followUpDelayHours !== undefined
            ? scalarUpdate.followUpDelayHours
            : queue.followUpDelayHours,
        followUpMaxAttempts:
          scalarUpdate.followUpMaxAttempts !== undefined
            ? scalarUpdate.followUpMaxAttempts
            : queue.followUpMaxAttempts,
        followUpInstructions:
          scalarUpdate.followUpInstructions !== undefined
            ? scalarUpdate.followUpInstructions
            : queue.followUpInstructions
      })
    : {};
  await queue.update({ ...scalarUpdate, ...mergedFollowUp });

  await queue.reload({
    include: [
      {
        model: Chatbot,
        as: "chatbots",
        include: [
          {
            model: User,
            as: "user"
          },
        ],
        // attributes: ["id", "name", "greetingMessage"],
        order: [[{ model: Chatbot, as: "chatbots" }, "id", "asc"], ["id", "ASC"]]
      }
    ],
    order: [[{ model: Chatbot, as: "chatbots" }, "id", "asc"], ["id", "ASC"]]
  });
  return queue;
};

export default UpdateQueueService;
