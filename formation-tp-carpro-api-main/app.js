const express = require('express')
const cors = require('cors')
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');

var authMiddleware = require('./lib/authMiddleware');
var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
var authRouter = require('./routes/auth');
var vehiclesRouter = require('./routes/vehicles');
var salesRouter = require('./routes/sales');

var app = express();


app.use(cors({
    origin: '*'
}))
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(authMiddleware);
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/auth', authRouter);
app.use('/vehicles', vehiclesRouter);
app.use('/sales', salesRouter);

module.exports = app;
