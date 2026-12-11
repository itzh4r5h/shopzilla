// Handling uncaught exception (registered first so it also catches errors during startup)
process.on('uncaughtException',(err)=>{
    console.log(err.message);
    console.log('Shutting down the server due to uncaught exception');
    process.exit(1)
})

// env configuration (loads .env), must be first so every module sees the variables
const { FRONTEND_URL } = require('./config/env')

const express = require('express')
const app  = express()
const passport = require('passport')
const cookieParser = require('cookie-parser')
const cors = require('cors')

// Required for Render or any proxy (so secure cookies work)
app.set("trust proxy", 1);

const { errorMiddleware } = require('./middlewares/error-middleware')
app.use(cors({
    origin: FRONTEND_URL,
    credentials: true
  }))

app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(passport.initialize())

require('./config/google-oauth')

// route imports
const product = require('./routes/product-route')
const user = require('./routes/user-route')
const order = require('./routes/order-route')
const payment = require('./routes/payment-route')


app.use('/api/v1',product)
app.use('/api/v1',user)
app.use('/api/v1',order)
app.use('/api/v1',payment)

//error handling middleware
app.use(errorMiddleware)


// connecting to database
const connectDatabase = require('./config/database')
connectDatabase()

app.listen(process.env.PORT,()=>{
    console.log(`Server is listening on http://localhost:${process.env.PORT}`);
})
