import mongoose from "mongoose"

const connectDb=async ()=>{
    await mongoose.connect(process.env.MONGODB_URI)
    console.log("db connected")
}

export const disconnectDb=()=>mongoose.disconnect()

export default connectDb
