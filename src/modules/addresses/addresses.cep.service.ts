
type ViaCepResponse = {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
};

export type AddressCepData = {
  cep: string;
  estado: string;
  cidade: string;
  bairro: string;
  logradouro: string;
  complemento: string | null;
};

export class CepServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "CepServiceError";
  }
}

export async function lookupCep(
  cep: string
): Promise<AddressCepData> {
  const cepLimpo = cep.replace(/\D/g, "");

  if (!/^\d{8}$/.test(cepLimpo)) {
    throw new CepServiceError(
      "Informe um CEP válido.",
      422
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `https://viacep.com.br/ws/${cepLimpo}/json/`,
      {
        signal: AbortSignal.timeout(5000),
      }
    );
  } catch {
    throw new CepServiceError(
      "Serviço de consulta de CEP indisponível no momento.",
      503
    );
  }

  if (!response.ok) {
    throw new CepServiceError(
      "Serviço de consulta de CEP indisponível.",
      503
    );
  }

  let data: ViaCepResponse;

  try {
    data = (await response.json()) as ViaCepResponse;

  } catch {
    throw new CepServiceError(
      "Resposta inválida do serviço de consulta de CEP.",
      502
    );
  }

  if (data.erro === true || data.erro === "true") {
    throw new CepServiceError(
      "CEP não encontrado.",
      404
    );
  }

  if (
    typeof data.cep !== "string" ||
    typeof data.uf !== "string" ||
    typeof data.localidade !== "string"
  ) {
    throw new CepServiceError(
      "Resposta inválida do serviço de consulta de CEP.",
      502
    );
  }

  return {
    cep: data.cep,
    estado: data.uf,
    cidade: data.localidade,
    bairro: data.bairro || "",
    logradouro: data.logradouro || "",
    complemento: data.complemento || null,
  };
}
