import { Router } from "express";
import { getPolicy, updatePolicy } from "../controllers/policyController.js";
import { validate } from "../middleware/validate.js";
import { updatePolicySchema } from "../validations/schemas.js";
import { authorize, protect } from "../middleware/auth.js";

const router = Router();

router.use(protect); // applies to every route below

router.get("/", getPolicy);
router.put("/", authorize("ADMIN", "MERCHANT"), validate(updatePolicySchema), updatePolicy);
router.post("/", authorize("ADMIN", "MERCHANT"), validate(updatePolicySchema), updatePolicy);
// matches React client

export default router;
