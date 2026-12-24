"use server";

import { z } from "zod";
import { action, date, deleteRow, optionalId, optionalText, positive, saveRow, text, type ActionState } from "@/lib/action";

const schema = z.object({
  id: optionalId, source: text("ที่มาของเงิน", 80), plot_id: optionalId, amount: positive("จำนวนเงิน"), received_on: date("วันที่ได้รับ"), note: optionalText,
});

export const saveIncome = action(schema, async (row) => saveRow("incomes", row, "รายรับ"));

export const deleteIncome = async (_: ActionState, form: FormData) => deleteRow("incomes", form);
