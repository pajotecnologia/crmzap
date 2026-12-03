import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { createTheme, ThemeProvider } from "@material-ui/core/styles";
import AgentEditorPage from "./AgentEditorPage";
import AgentActionsTab from "./AgentActionsTab";
import { AuthContext } from "../../context/Auth/AuthContext";
import api from "../../services/api";

jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockLocation = { pathname: "/prompts/create/15", state: {} };
const mockParams = { id: "15" };
const mockHistory = {
  location: mockLocation,
  replace: mockReplace,
  push: mockPush,
  block: () => jest.fn()
};

jest.mock("react-router-dom", () => ({
  useHistory: () => mockHistory,
  useLocation: () => mockLocation,
  useParams: () => mockParams,
  matchPath: () => null
}));

jest.mock("../../services/api", () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn()
}));

const mockFeatureFlagsResult = {
  flags: {
    enableInventory: true,
    enableAgentScript: true,
    enableAgentActions: true,
    enableAgentFaq: true,
    enableAgentKnowledge: true
  },
  loaded: true
};

jest.mock("../../hooks/useCompanyFeatureFlags", () => () => mockFeatureFlagsResult);

jest.mock("../../hooks/useAnthropicIntegration", () => () => ({
  loading: false,
  integration: null
}));
jest.mock("../../hooks/useGeminiIntegration", () => () => ({
  loading: false,
  integration: null
}));
jest.mock("../../hooks/useGrokIntegration", () => () => ({
  loading: false,
  integration: null
}));

jest.mock("../../components/ActivitiesStyleLayout", () => ({ title, children }) => (
  <div data-testid="layout">
    <h1>{title}</h1>
    {children}
  </div>
));
jest.mock("../../components/ForbiddenPage", () => () => <div>Forbidden</div>);
jest.mock("./components/AgentIntegrationSection", () => () => <div>IntegrationSection</div>);
jest.mock("./AgentScriptEditor", () => {
  const Mock = () => <div>ScriptEditor</div>;
  Mock.getHashMediaFilter = () => null;
  Mock.getStarFilter = () => null;
  return {
    __esModule: true,
    default: Mock,
    getHashMediaFilter: () => null,
    getStarFilter: () => null
  };
});
jest.mock("./AgentScriptPickerModal", () => () => null);
jest.mock("./AgentScriptHelpModal", () => () => null);
jest.mock("./components/AgentInventoryTab", () => () => <div>InventoryTab</div>);

const theme = createTheme();

describe("AgentEditorPage & AgentActionsTab edit loading transition", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === "/prompt/15") {
        return Promise.resolve({
          data: {
            id: 15,
            name: "Agente Teste",
            prompt: "Regras",
            apiKey: "",
            model: "gpt-5.5"
          }
        });
      }
      if (url === "/prompt/15/smart-actions") {
        return Promise.resolve({ data: { actions: [] } });
      }
      if (url === "/prompt-action-presets") {
        return Promise.resolve({ data: { presets: [] } });
      }
      return Promise.resolve({ data: [] });
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders AgentEditorPage in edit mode without React hook-order crash when loading finishes", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    act(() => {
      ReactDOM.render(
        <ThemeProvider theme={theme}>
          <AuthContext.Provider value={{ user: { id: 1, companyId: 1, profile: "admin" } }}>
            <AgentEditorPage />
          </AuthContext.Provider>
        </ThemeProvider>,
        container
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(container.textContent).toContain("Agente");
    expect(container.textContent).not.toBe("");
  });

  it("renders AgentActionsTab without React hook-order crash when loading finishes", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    act(() => {
      ReactDOM.render(
        <ThemeProvider theme={theme}>
          <AgentActionsTab promptId={15} inventoryEnabled={false} />
        </ThemeProvider>,
        container
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(container.textContent).toContain("Ações inteligentes");
  });
});
