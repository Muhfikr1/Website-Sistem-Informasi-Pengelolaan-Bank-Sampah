import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";
import { logger } from "@/lib/logger";

export async function POST() {
  try {
    await deleteSession();
    return NextResponse.json({
      success: true,
      message: "Logout berhasil.",
    });
  } catch (error) {
    logger.error({ err: error }, "Error pada proses logout");
    return NextResponse.json(
      { error: "Gagal memproses logout." },
      { status: 500 }
    );
  }
}
