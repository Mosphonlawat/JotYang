import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/lib/action";

// ส่งไม่ถึงเซิร์ฟเวอร์ (เน็ตหลุด) ให้บอกในฟอร์มและคงข้อมูลที่กรอกไว้ ถ้าปล่อยผ่านทั้งหน้าจะกลายเป็นหน้า error
export const keepOnFail = <Args extends unknown[], Result extends ActionState>(send: (...args: Args) => Promise<Result>) =>
  async (...args: Args): Promise<Result | ActionState> => {
    try {
      return await send(...args);
    } catch (error) {
      unstable_rethrow(error); // การเปลี่ยนหน้าของ Next (redirect) ต้องผ่านไปได้
      return { error: "ส่งไม่สำเร็จ เน็ตอาจหลุด ข้อมูลที่กรอกยังอยู่ กดอีกครั้งเมื่อมีสัญญาณ แล้วดูว่าไม่ได้ลงซ้ำ" };
    }
  };
