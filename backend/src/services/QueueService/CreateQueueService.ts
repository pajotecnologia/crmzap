import * as Yup from "yup";
import AppError from "../../errors/AppError";
import Chatbot from "../../models/Chatbot";
import Queue from "../../models/Queue";
import Company from "../../models/Company";
import Plan from "../../models/Plan";
import { normalizeQueueFollowUpFields } from "../../helpers/queueFollowUpConfig";

interface QueueData {
  name: string;
  color: string;
  companyId: number;
  greetingMessage?: string;
  outOfHoursMessage?: string;
  schedules?: any[];
  chatbots?: Chatbot[];
  orderQueue?: number;
  ativarRoteador?: boolean;
  tempoRoteador: number;
  integrationId?: number;
  fileListId?: number;
  closeTicket?: boolean;
  typeRandomMode?: string;
  randomizeImmediate?: boolean;
  tipoIntegracao?: string;
  sendQueueEntryMessage?: boolean;
  queueEntryMessage?: string;
  isSystem?: boolean;
  followUpEnabled?: boolean;
  followUpPromptId?: number | null;
  followUpTriggerMode?: string;
  followUpDelayHours?: number;
  followUpMaxAttempts?: number;
  followUpInstructions?: string | null;
}

const CreateQueueService = async (queueData: QueueData): Promise<Queue> => {
  const { color, name, companyId } = queueData;

  const company = await Company.findOne({
    where: {
      id: companyId
    },
    include: [{ model: Plan, as: "plan" }]
  });

  const isSystemQueue = Boolean((queueData as any).isSystem);

  if (company !== null && !isSystemQueue) {
    const queuesCount = await Queue.count({
      where: {
        companyId,
        isSystem: false
      }
    });

    const planLimit = Number(company.plan?.queues ?? 0);
    if (planLimit > 0 && queuesCount >= planLimit) {
      throw new AppError(`Numero maximo de filas ja alcancado: ${queuesCount}`);
    }
  }

  const queueSchema = Yup.object().shape({
    name: Yup.string()
      .min(2, "ERR_QUEUE_INVALID_NAME")
      .required("ERR_QUEUE_INVALID_NAME")
      .test(
        "Check-unique-name",
        "ERR_QUEUE_NAME_ALREADY_EXISTS",
        async value => {
          if (value) {
            const queueWithSameName = await Queue.findOne({
              where: { name: value, companyId }
            });

            return !queueWithSameName;
          }
          return false;
        }
      ),
    color: Yup.string()
      .required("ERR_QUEUE_INVALID_COLOR")
      .test("Check-color", "ERR_QUEUE_INVALID_COLOR", async value => {
        if (value) {
          const colorTestRegex = /^#[0-9a-f]{3,6}$/i;
          return colorTestRegex.test(value);
        }
        return false;
      })
      .test(
        "Check-color-exists",
        "ERR_QUEUE_COLOR_ALREADY_EXISTS",
        async value => {
          if (value) {
            const queueWithSameColor = await Queue.findOne({
              where: { color: value, companyId }
            });
            return !queueWithSameColor;
          }
          return false;
        }
      )
  });

  try {
    await queueSchema.validate({ color, name });
  } catch (err: any) {
    throw new AppError(err.message);
  }

  const { chatbots: _chatbots, ...scalarData } = queueData as QueueData & {
    chatbots?: Chatbot[];
  };

  // Frontend create sends only name/color; controller still forwards undefined fields.
  // Spreading those AFTER defaults was wiping NOT NULL columns -> 500 (toast silenced).
  const cleaned = Object.fromEntries(
    Object.entries(scalarData).filter(([, value]) => value !== undefined)
  ) as Partial<QueueData>;
  const followUpNorm = normalizeQueueFollowUpFields(cleaned);

  const queue = await Queue.create({
    ...cleaned,
    ...followUpNorm,
    ativarRoteador: cleaned.ativarRoteador ?? false,
    tempoRoteador: cleaned.tempoRoteador ?? 0,
    closeTicket: cleaned.closeTicket ?? false,
    randomizeImmediate: cleaned.randomizeImmediate ?? false,
    typeRandomMode: cleaned.typeRandomMode || "RANDOM"
  });

  return queue;
};

export default CreateQueueService;
