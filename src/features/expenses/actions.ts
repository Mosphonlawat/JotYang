"use server";

import { z } from "zod";
import { action, date, deleteRow, id, optionalId, optionalText, positive, saveRow, type ActionState } from "@/lib/action";

const schema = z.object({
  id: optionalId, category_id: id("หมวด"), plot_id: optionalId, amount: positive("จำนวนเงิน"), spent_on: date("วันที่จ่าย"), note: optionalText,
});

export const saveExpense = action(schema, async (row) => saveRow("expenses", row, "รายจ่าย"));

export const deleteExpense = async (_: ActionState, form: FormData) => deleteRow("expenses", form);
