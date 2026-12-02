import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react"
import { CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts"
import { DateTime, Settings } from "luxon";
import {
    ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart"
import { Skeleton } from "./ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { ButtonGroup } from "./ui/button-group";
import numeral from "numeral";
import { useExpensesByCategoryTimeseries } from "@/api/hooks";
import { useDashboardMiembro } from "@/components/dashboard-miembro";
import { useLayoutMode } from "@/shell/useLayoutMode";

Settings.defaultLocale = "es";

const CHART_COLORS = [
    "var(--chart-1)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--chart-5)",
];

interface ExpensesByCategoryTimeseriesChartProps {
    filterTopN?: number;
}

function ExpensesByCategoryTimeseriesChart(props: ExpensesByCategoryTimeseriesChartProps, ref: React.Ref<unknown>) {
    const { filterTopN } = props;
    const [activeChart, setActiveChart] = useState<string>("")
    const [nMonths, setNMonths] = useState<number>(9)
    const isMobile = useLayoutMode() === "mobile";

    const miembroId = useDashboardMiembro();
    const { data: expensesData, isLoading, refetch } = useExpensesByCategoryTimeseries(nMonths, miembroId);

    const safeExpensesData = expensesData ?? { labels: [], datasets: [], range: { start: "", end: "" } };

    // Keep ref for backwards compatibility
    useImperativeHandle(ref, () => ({
        refetchData: () => refetch(),
    }))

    // Filter and sort datasets by total amount
    const filteredDatasets = useMemo(() => {
        // Calculate total for each category
        const datasetsWithTotal = safeExpensesData.datasets.map(dataset => ({
            ...dataset,
            total: dataset.data.reduce((sum, value) => sum + value, 0)
        }));

        // Sort by total descending
        const sortedDatasets = datasetsWithTotal.sort((a, b) => b.total - a.total);

        // Filter top N if specified
        if (filterTopN && filterTopN > 0) {
            return sortedDatasets.slice(0, filterTopN);
        }

        return sortedDatasets;
    }, [safeExpensesData.datasets, filterTopN]);

    // Set active chart to first category when data loads
    useEffect(() => {
        if (filteredDatasets.length > 0 && !activeChart) {
            setActiveChart(`category_${filteredDatasets[0].categoryId}`);
        }
    }, [filteredDatasets, activeChart]);

    // Calculate totals for each category
    const totals = useMemo(() => {
        return filteredDatasets.reduce((acc, dataset) => {
            acc[`category_${dataset.categoryId}`] = dataset.data.reduce((sum, value) => sum + value, 0);
            return acc;
        }, {} as Record<string, number>);
    }, [filteredDatasets]);

    // Build dynamic chart config based on filtered datasets
    const chartConfig: ChartConfig = useMemo(() => {
        return filteredDatasets.reduce((config, dataset, index) => {
            config[`category_${dataset.categoryId}`] = {
                label: dataset.label,
                color: CHART_COLORS[index % CHART_COLORS.length],
            };
            return config;
        }, {} as ChartConfig);
    }, [filteredDatasets]);

    // Transform data for Recharts
    const chartData = useMemo(() => {
        return safeExpensesData.labels.map((label: string, index: number) => {
            const monthName = DateTime.fromFormat(label, "yyyy-MM").toFormat("MMMM").slice(0, 3);
            const dataPoint: any = { month: monthName, monthLabel: label };

            filteredDatasets.forEach((dataset) => {
                dataPoint[`category_${dataset.categoryId}`] = dataset.data[index];
            });

            return dataPoint;
        });
    }, [safeExpensesData.labels, filteredDatasets]);

    if (isLoading) {
        return (
            <Card className="py-4 sm:py-0 w-full min-w-0 overflow-hidden">
                <CardHeader className="flex flex-col border-b p-0! sm:flex-row sm:items-stretch justify-between min-w-0 w-full">
                    <div className="flex flex-col justify-center gap-1 px-6 py-3 sm:py-0 shrink-0">
                        <CardTitle>Gastos por categoría</CardTitle>
                        <CardDescription>
                            <ButtonGroup className="mt-1 mb-1">
                                <Button
                                    variant={nMonths === 13 ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setNMonths(13)}
                                    className="h-10 px-3 text-sm sm:h-6 sm:px-2 sm:text-xs"
                                >
                                    13M
                                </Button>
                                <Button
                                    variant={nMonths === 9 ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setNMonths(9)}
                                    className="h-10 px-3 text-sm sm:h-6 sm:px-2 sm:text-xs"
                                >
                                    9M
                                </Button>
                            </ButtonGroup>
                        </CardDescription>
                    </div>
                </CardHeader>
                <CardContent className="px-2 sm:p-6">
                    <Skeleton className="h-50 w-full" />
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="py-4 sm:py-0 w-full min-w-0 overflow-hidden">
            <CardHeader className="flex flex-col border-b p-0! sm:flex-row sm:items-stretch justify-between min-w-0 w-full">
                <div className="flex flex-col justify-center gap-1 px-6 py-3 sm:py-0 shrink-0">
                    <CardTitle className="flex items-center gap-2">
                        Gastos por categoría
                    </CardTitle>
                    <CardDescription>
                        <ButtonGroup className="mt-1 mb-1">
                            <Button
                                variant={nMonths === 13 ? "default" : "outline"}
                                size="sm"
                                onClick={() => setNMonths(13)}
                                className="h-10 px-3 text-sm sm:h-6 sm:px-2 sm:text-xs"
                            >
                                13M
                            </Button>
                            <Button
                                variant={nMonths === 9 ? "default" : "outline"}
                                size="sm"
                                onClick={() => setNMonths(9)}
                                className="h-10 px-3 text-sm sm:h-6 sm:px-2 sm:text-xs"
                            >
                                9M
                            </Button>
                        </ButtonGroup>
                    </CardDescription>
                </div>
                <div className="flex-1 min-w-0 overflow-x-auto">
                    <div className="flex flex-row shrink-0">
                        {filteredDatasets.map((dataset) => {
                            const key = `category_${dataset.categoryId}`;
                            return (
                                <button
                                    key={key}
                                    data-active={activeChart === key}
                                    className="data-[active=true]:bg-muted/50 flex flex-col justify-center gap-1 border-t px-4 py-3 text-left sm:border-t-0 sm:border-l sm:px-6 sm:py-4 shrink-0 min-w-[130px]"
                                    onClick={() => setActiveChart(key)}
                                >
                                    <span className="text-muted-foreground whitespace-nowrap block">
                                        {chartConfig[key]?.label}
                                    </span>
                                    <span className="text-lg font-semibold tracking-tight whitespace-nowrap block">
                                        {numeral(totals[key]).format("0,0")}
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </div>
            </CardHeader>
            <CardContent className="px-2 sm:p-6">
                <ChartContainer
                    config={chartConfig}
                    className="aspect-auto h-50 w-full"
                >
                    <LineChart
                        accessibilityLayer
                        data={chartData}
                        margin={{
                            top: isMobile ? 10 : 30,
                            left: 50,
                            right: isMobile ? 12 : 50,
                        }}
                    >
                        <CartesianGrid vertical={false} />
                        <XAxis
                            dataKey="month"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            minTickGap={32}
                        />
                        <YAxis
                            tickLine={false}
                            axisLine={false}
                            tickMargin={30}
                            tickFormatter={(value: any) => numeral(Number(value)).format("0,0")}
                        />
                        <ChartTooltip
                            cursor={false}
                            offset={25}
                            content={<ChartTooltipContent className="w-fit text-base uppercase border border-muted-foreground" formatter={(o: any) => (<div>{numeral(o).format("0,0")}</div>)} />}
                        />
                        <Line
                            dataKey={activeChart}
                            type="monotone"
                            stroke={`var(--color-${activeChart})`}
                            strokeWidth={2}
                            dot={{
                                fill: `var(--color-${activeChart})`,
                            }}
                            activeDot={{
                                r: 6,
                            }}
                        >
                            {/* Point labels collide at phone width - the tooltip covers it there. */}
                            {!isMobile && (
                                <LabelList
                                    position="top"
                                    offset={12}
                                    className="fill-foreground"
                                    fontSize={14}
                                    formatter={(value: any) => numeral(Number(value)).format("0,0")}
                                />
                            )}
                        </Line>
                    </LineChart>
                </ChartContainer>
            </CardContent>
        </Card>
    )
}

export default forwardRef(ExpensesByCategoryTimeseriesChart)
