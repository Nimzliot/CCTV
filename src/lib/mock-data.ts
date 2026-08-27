export const campusMovementData = `
Timestamp,Location,Individuals
2024-07-23T08:00:00Z,Library,15
2024-07-23T08:05:00Z,Main Quad,25
2024-07-23T09:00:00Z,Engineering Building,50
2024-07-23T09:15:00Z,Library,-5
2024-07-23T12:00:00Z,Cafeteria,150
2024-07-23T14:00:00Z,Gym,30
2024-07-23T18:00:00Z,Main Quad,40
2024-07-23T23:00:00Z,Engineering Building,5
2024-07-23T23:30:00Z,Research Lab,2
2024-07-24T02:00:00Z,Main Quad,3
2024-07-24T03:15:00Z,Science Lab A,1
`;

export const accessLogs = `
Timestamp,UserID,Location,Action,Status
2024-07-23T08:55:00Z,user_123,Engineering Building,ENTRY,SUCCESS
2024-07-23T17:30:00Z,user_456,Research Lab,ENTRY,SUCCESS
2024-07-23T22:45:00Z,user_789,Engineering Building,ENTRY,SUCCESS
2024-07-23T23:28:00Z,user_456,Research Lab,EXIT,SUCCESS
2024-07-24T03:14:00Z,user_unknown,Science Lab A,ENTRY,FAILED
`;

export const normalTimePatterns = `
- Campus is most active between 8 AM and 6 PM on weekdays.
- Buildings like the Library and Cafeteria see high traffic during the day.
- Research Labs and specific department buildings have restricted access, with usage primarily by authorized personnel, sometimes extending into late hours for experiments.
- The Gym is popular in the late afternoon and evening.
- General access to academic buildings is restricted after 10 PM, except for authorized students and staff.
- The Main Quad is a common area for students to gather throughout the day and early evening.
- Late-night activity (after 11 PM) is minimal and usually confined to dormitories and specific 24/7 study areas. Any activity in other academic or administrative buildings is unusual.
`;
