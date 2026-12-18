
import bcrypt from "bcrypt";

import db from "../../config/database";
import { AuthError } from "../auth/auth.service";

import type {
  UpdateProfileInput,
  ChangePasswordInput,
  DeleteAccountInput,
} from "./profile.validator";

class ProfileService {
  /**
   * Consultar perfil do usuário
   */
  async getProfile(usuarioId: string) {
    const usuario = await db("sh_usuarios")
      .select(
        "id",
        "nome",
        "email",
        "telefone",
        "tipo",
        "status",
        "email_verificado_em",
        "created_at",
        "updated_at"
      )
      .where({
        id: usuarioId,
        status: "ATIVO",
      })
      .whereNull("deleted_at")
      .first();

    if (!usuario) {
      throw new AuthError("Usuário não encontrado ou inativo.", 404);
    }

    return usuario;
  }

  /**
   * Atualizar perfil do usuário
   */
  async updateProfile(
    usuarioId: string,
    input: UpdateProfileInput
  ) {
    const usuario = await db("sh_usuarios")
      .select("id")
      .where({
        id: usuarioId,
        status: "ATIVO",
      })
      .whereNull("deleted_at")
      .first();

    if (!usuario) {
      throw new AuthError("Usuário não encontrado ou inativo.", 404);
    }

    const dadosAtualizacao: {
      nome?: string;
      telefone?: string | null;
      updated_at: Date;
    } = {
      updated_at: new Date(),
    };

    if (input.nome !== undefined) {
      dadosAtualizacao.nome = input.nome;
    }

    if (input.telefone !== undefined) {
      dadosAtualizacao.telefone = input.telefone;
    }

    await db("sh_usuarios")
      .where({ id: usuarioId })
      .update(dadosAtualizacao);

    return this.getProfile(usuarioId);
  }

  /**
   * Alterar senha do usuário autenticado
   */
  async changePassword(
    usuarioId: string,
    input: ChangePasswordInput
  ): Promise<void> {
    await db.transaction(async (trx) => {
      const usuario = await trx("sh_usuarios")
        .select("id", "senha")
        .where({
          id: usuarioId,
          status: "ATIVO",
        })
        .whereNull("deleted_at")
        .forUpdate()
        .first();

      if (!usuario) {
        throw new AuthError(
          "Usuário não encontrado ou inativo.",
          404
        );
      }

      // Conferir a senha atual.
      const senhaAtualValida = await bcrypt.compare(
        input.senhaAtual,
        usuario.senha
      );

      if (!senhaAtualValida) {
        throw new AuthError("Senha atual incorreta.", 401);
      }

      // Gerar hash da nova senha.
      const novaSenhaHash = await bcrypt.hash(
        input.novaSenha,
        12
      );

      // Atualizar senha.
      await trx("sh_usuarios")
        .where({ id: usuarioId })
        .update({
          senha: novaSenhaHash,
          updated_at: new Date(),
        });

      // Revogar todos os refresh tokens ativos do usuário.
      await trx("sh_refresh_tokens")
        .where({ usuario_id: usuarioId })
        .whereNull("revoked_at")
        .update({
          revoked_at: new Date(),
        });
    });
  }
   
  /**
   * Excluir logicamente a conta do usuário autenticado
   */
   
  async deleteAccount(
    usuarioId: string,
    input: DeleteAccountInput
  ): Promise<void> {
    await db.transaction(async (trx) => {
      const usuario = await trx("sh_usuarios")
        .select("id", "senha")
        .where({
          id: usuarioId,
          status: "ATIVO",
        })
        .whereNull("deleted_at")
        .forUpdate()
        .first();

      if (!usuario) {
        throw new AuthError(
          "Usuário não encontrado ou inativo.",
          404
        );
      }

      // Confirmar a senha atual.
      const senhaValida = await bcrypt.compare(
        input.senhaAtual,
        usuario.senha
      );

      if (!senhaValida) {
        throw new AuthError("Senha atual incorreta.", 401);
      }

      const agora = new Date();

      // Realizar exclusão lógica.
      await trx("sh_usuarios")
        .where({ id: usuarioId })
        .update({
          deleted_at: agora,
          updated_at: agora,
        });

      // Revogar todos os refresh tokens ativos.
      await trx("sh_refresh_tokens")
        .where({ usuario_id: usuarioId })
        .whereNull("revoked_at")
        .update({
          revoked_at: agora,
        });
    });
  }

}

export default new ProfileService();
