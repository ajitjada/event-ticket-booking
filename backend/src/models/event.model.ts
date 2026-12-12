import mongoose, { Document, Schema } from 'mongoose';

export interface IEventDocument extends Document {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}

function stripVersion(_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> {
  delete ret.__v;
  return ret;
}

const eventSchema = new Schema<IEventDocument>(
  {
    eventCode: {
      type: String,
      required: [true, 'Event code is required'],
      trim: true,
      uppercase: true,
      minlength: [2, 'Event code must be at least 2 characters long'],
      maxlength: [50, 'Event code cannot exceed 50 characters'],
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      minlength: [2, 'Event name must be at least 2 characters long'],
      maxlength: [150, 'Event name cannot exceed 150 characters'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      minlength: [2, 'Venue must be at least 2 characters long'],
      maxlength: [200, 'Venue cannot exceed 200 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      minlength: [2, 'Category must be at least 2 characters long'],
      maxlength: [100, 'Category cannot exceed 100 characters'],
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time are required'],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [0, 'Ticket price cannot be negative'],
    },
    totalSeats: {
      type: Number,
      required: [true, 'Total seats is required'],
      min: [1, 'Total seats must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Total seats must be an integer',
      },
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available seats is required'],
      min: [0, 'Available seats cannot be negative'],
      validate: {
        validator: function (
          this: IEventDocument | mongoose.Query<unknown, IEventDocument>,
          value: number,
        ): boolean {
          if (!Number.isInteger(value)) {
            return false;
          }
          if (this instanceof mongoose.Query) {
            const update = this.getUpdate() as Record<string, unknown> | null;
            const totalSeats =
              update?.totalSeats ??
              (update?.$set as Record<string, unknown> | undefined)?.totalSeats;
            return typeof totalSeats !== 'number' || value <= totalSeats;
          }
          return typeof this.totalSeats !== 'number' || value <= this.totalSeats;
        },
        message: 'Available seats must be an integer and cannot exceed total seats',
      },
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripVersion },
    toObject: { transform: stripVersion },
  },
);

eventSchema.index({ eventCode: 1 }, { unique: true });
eventSchema.index({ dateTime: 1 });
eventSchema.index({ category: 1, dateTime: 1 });
eventSchema.index({ venue: 1, dateTime: 1 });
eventSchema.index({ ticketPrice: 1 });

export const EventModel = mongoose.model<IEventDocument>('Event', eventSchema);
