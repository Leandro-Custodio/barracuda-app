import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "../../app/components/auth/LoginForm";

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("../../app/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithPassword: mocks.signInWithPassword } }),
}));

describe("LoginForm integration", () => {
  beforeEach(() => {
    mocks.signInWithPassword.mockReset();
    mocks.push.mockReset();
    mocks.refresh.mockReset();
  });

  it("shows a clear error when the family credentials are rejected", async () => {
    const user = userEvent.setup();
    mocks.signInWithPassword.mockResolvedValue({ error: { message: "Invalid credentials" } });
    render(<LoginForm redirectTo="/registrar" />);

    await user.type(screen.getByLabelText("E-mail da família"), "pai@example.com");
    await user.type(screen.getByLabelText("Senha"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Entrar para registrar viagens" }));

    expect(await screen.findByText("E-mail ou senha inválidos. Confira e tente novamente.")).not.toBeNull();
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "pai@example.com",
      password: "wrong-password",
    });
  });

  it("shows a retry message when the authentication service is unavailable", async () => {
    const user = userEvent.setup();
    mocks.signInWithPassword.mockRejectedValue(new Error("Network unavailable"));
    render(<LoginForm />);

    await user.type(screen.getByLabelText("E-mail da família"), "pai@example.com");
    await user.type(screen.getByLabelText("Senha"), "secret");
    await user.click(screen.getByRole("button", { name: "Entrar para registrar viagens" }));

    expect(await screen.findByText("Não foi possível conectar agora. Tente novamente.")).not.toBeNull();
  });
});
