// connect to MongoDB once, reuse it after
import mongoose from "mongoose"

const mongodbUrl=process.env.MONGODB_URL

if(!mongodbUrl){
    throw new Error("db url not found!")
}

// save connection on global, hot reload will reuse it
let cached=global.mongooseConn
if(!cached){
    cached=global.mongooseConn={conn:null,promise:null}
}

const connectDb=async () => {
    // already connected, use the same one
    if(cached.conn){
        return cached.conn
    }


    // first time, connect and save it
    if(!cached.promise){
        cached.promise=mongoose.connect(mongodbUrl).then(c=>c.connection)
    }

try {
    // wait for connect, then give connection back
    const conn=await cached.promise
    cached.conn=conn
    return conn
} catch (error) {
    // failed once should not poison every later request
    cached.promise=null
    throw error
}

}

export default connectDb