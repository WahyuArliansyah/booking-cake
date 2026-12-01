import app from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
    console.log(`Booking Cake API berjalan di http://localhost:${env.PORT} (${env.NODE_ENV})`);
});