import { Card, CardContent } from "./ui/card";

const StatCard = ({ title, value, icon: Icon, trend, color = "primary", delay = 0 }) => {
  const colorStyles = {
    primary: "bg-primary/10 text-primary",
    accent: "bg-accent/10 text-accent",
    success: "bg-emerald-100 text-emerald-600",
    warning: "bg-amber-100 text-amber-600",
  };

  return (
    <Card
      className="card-shadow hover:card-shadow-hover transition-shadow duration-300 animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
      data-testid={`stat-card-${title.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground font-medium">{title}</p>
            <p className="text-3xl font-bold mt-2 tracking-tight">{value}</p>
            {trend && (
              <p className={`text-xs mt-2 ${trend > 0 ? "text-emerald-600" : "text-red-500"}`}>
                {trend > 0 ? "+" : ""}
                {trend}% from last month
              </p>
            )}
          </div>
          {Icon && (
            <div className={`p-3 rounded-xl ${colorStyles[color]}`}>
              <Icon className="w-6 h-6" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default StatCard;
