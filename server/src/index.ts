import app from "./app";
import { logger } from "./lib/logger";


const port = process.env.PORT || 4000;
app.listen(port, () => logger.info(`API running on http://localhost:${port}`));