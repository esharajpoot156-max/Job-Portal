import express from "express";
import cookieParser from "cookie-parser"; 
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./utils/db.js";
import userRoute from "./routes/user.routes.js"
import companyRoute from "./routes/company.routes.js"
import jobRoute from "./routes/Job.routes.js"
import applicationRoute from "./routes/application.route.js"
import messageRoute from "./routes/message.routes.js"
import { app, server } from "./utils/socket.js";
import notificationRoute from "./routes/notification.routes.js";
import adminRoute from "./routes/admin.routes.js";
import supportRoute from "./routes/support.routes.js";
import leadRoute from "./routes/lead.routes.js";

dotenv.config({});

//Middleware
// rawBody is needed to verify the signature on Facebook webhooks
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({extended:true}))
app.use(cookieParser());

const corsOptions = {
    origin: ["http://localhost:5173", "https://job-portal-rose-theta.vercel.app"],
    credentials: true
}

app.use(cors(corsOptions)); 

const PORT = process.env.PORT || 3000;

app.use("/api/v1/user",userRoute);
app.use("/api/v1/company",companyRoute);
app.use("/api/v1/job",jobRoute); 
app.use("/api/v1/application",applicationRoute); 
app.use("/api/v1/message",messageRoute);
app.use("/api/v1/notification", notificationRoute);
app.use("/api/v1/admin", adminRoute);
app.use("/api/v1/support", supportRoute);
app.use("/api/v1/lead", leadRoute);

connectDB().then(()=>{
    server.listen(PORT,()=>{
        console.log(`Server running at port ${PORT}`);
    });
});