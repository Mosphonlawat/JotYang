import "server-only";
import { rows } from "@/lib/query";
import type { Expense, ExpenseCategory } from "@/types";

export const getExpenses = (from: string, to: string) => rows<Expense[]>((db) =>
  db.from("expenses").select("*, plot:plots(name), category:expense_categories(name), fertilizer:fertilizer_logs(id)")
    .gte("spent_on", from).lte("spent_on", to).order("spent_on", { ascending: false }).order("created_at", { ascending: false }));

export const getCategories = () => rows<ExpenseCategory[]>((db) => db.from("expense_categories").select("*").order("name"));
