import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import mongoose from 'mongoose';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger('DatabaseModule');
        const uri = configService.get<string>('mongodbUri');

        // Protect against NoSQL operator injection in Mongoose queries
        mongoose.set('sanitizeFilter', true);

        return {
          uri,
          autoIndex: true,
          serverSelectionTimeoutMS: 5000,
          connectionFactory: (connection: mongoose.Connection) => {
            connection.on('connected', () => {
              logger.log('Connected to MongoDB');
            });
            connection.on('error', (err: Error) => {
              logger.error(`MongoDB connection error: ${err.message}`);
            });
            connection.on('disconnected', () => {
              logger.warn('MongoDB disconnected');
            });
            return connection;
          },
        };
      },
    }),
  ],
})
export class DatabaseModule {}
