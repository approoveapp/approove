import { NextRequest, NextResponse } from "next/server";
import { localizedText } from "@/lib/locale";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { buildLoginCodeEmail } from "@/lib/email-templates/login-code";
import { getRequestLocale } from "@/lib/request-locale";
import { emailSchema } from "@/lib/email-address";
import { issueLoginCode } from "@/lib/login-code";
import { apiErrorResponse } from "@/lib/api-error";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  email: emailSchema,
});

// Mesma resposta para e-mail cadastrado ou não: o endpoint não revela contas.
const GENERIC_RESPONSE = { success: true };

function sendFailedResponse(locale: Awaited<ReturnType<typeof getRequestLocale>>) {
  return NextResponse.json(
    {
      error: localizedText(locale, "Erro ao enviar o código. Tente novamente.", "Couldn't send the code. Please try again."),
    },
    { status: 500 }
  );
}

export async function POST(request: NextRequest) {
  const locale = await getRequestLocale();
  try {
    const { email } = schema.parse(await request.json());

    await enforceRateLimit("sendCodeIp", clientIp(request.headers));
    await enforceRateLimit("sendCodeEmail", email);

    // Sem e-mail configurado em produção o código nunca chega: falha visível, não sucesso.
    // A checagem vem antes de procurar a conta, para o erro ser o mesmo com ou sem cadastro.
    if (!isEmailConfigured() && process.env.NODE_ENV === "production") {
      console.error("[send-code] Login code email not sent: email not configured");
      return sendFailedResponse(locale);
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const code = await issueLoginCode(email);

    const emailContent = buildLoginCodeEmail({
      name: user.name || email,
      code,
      locale: await getRequestLocale(),
    });

    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });

    // Em desenvolvimento, sem e-mail configurado, o envio é pulado e o fluxo segue.
    if (!result.ok && !result.skipped) {
      console.error("[send-code] Login code email not sent:", result.error);
      return sendFailedResponse(locale);
    }

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    const handled = apiErrorResponse(error, locale);
    if (handled) return handled;
    console.error("Error sending login code:", error);
    return NextResponse.json(
      { error: localizedText(locale, "Erro interno do servidor", "Internal server error.") },
      { status: 500 }
    );
  }
}
