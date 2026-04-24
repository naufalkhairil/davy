import type { SchemaColumn } from "../lib/types";

export default function SchemaPreview({ columns }: { columns: SchemaColumn[] }) {
  return (
    <table className="w-full text-xs mt-1">
      <thead>
        <tr className="border-b border-gray-200 dark:border-gray-600">
          <th className="text-left py-1 pr-3 text-gray-500 dark:text-gray-400 font-medium">Column</th>
          <th className="text-left py-1 pr-3 text-gray-500 dark:text-gray-400 font-medium">Type</th>
          <th className="text-left py-1 text-gray-500 dark:text-gray-400 font-medium">Nullable</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
        {columns.map(c => (
          <tr key={c.column_name}>
            <td className="py-1 pr-3 text-gray-800 dark:text-gray-200 font-mono">{c.column_name}</td>
            <td className="py-1 pr-3 text-gray-600 dark:text-gray-300">{c.data_type}</td>
            <td className="py-1 text-gray-600 dark:text-gray-300">{c.is_nullable}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
