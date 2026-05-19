import { z } from "zod";

export const createLeadSchema = z.object({
  customerName: z.string().min(1, "Name is required").max(200),
  phone: z.string().min(5, "Phone is required").max(30),
  city: z.string().min(1, "City is required").max(100),
  description: z.string().min(1, "Description is required").max(2000),
  serviceId: z.string().min(1, "Service is required"),
});

export const resetQuotaWebhookSchema = z.object({
  eventKey: z.string().min(1, "eventKey is required").max(255),
});
